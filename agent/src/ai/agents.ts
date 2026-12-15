/**
 * The three AI jobs, each with its instructions and its validation.
 *
 * Pattern for all three: the model proposes, our code checks the proposal
 * against stored evidence, and falls back to the deterministic result when
 * the check fails. The model never has the final word on facts.
 */
import { z } from "zod";
import type { Business, ResearchSettings, WebsiteAudit } from "../../../src/types/index";
import type { ReasoningModel } from "./model";
import { runModelLoop, type LoopTool } from "./loop";
import { researchPlanSchema, rulePlanner, type Planner, type ResearchPlan } from "../engine/planner";
import { decideWebsite, type UrlCheck, type WebsiteDecision } from "../engine/verify";
import type { BusinessNotes } from "../engine/memory";

/* =====================================================================
 * 1. Planner: read the objective, adjust the plan within code limits
 * ===================================================================== */

export const planAdjustmentSchema = z.object({
  interpretation: z.string().min(5).max(300),
  emphasis: z.enum(["no_website", "needs_improvement", "any"]),
  qualifyThreshold: z.number().int().min(30).max(80),
});

const PLAN_INSTRUCTIONS = `You plan research for LocalLead, a tool that finds local businesses that need a website or a better one.
Read the user's objective and settings. Decide:
- emphasis: "no_website" if they want businesses without a site, "needs_improvement" if they want sites to redesign/fix, otherwise "any".
- qualifyThreshold: 30-80. Lower = more leads, higher = only strong leads. Default 50.
- interpretation: one plain sentence saying what you understood.
Reply with JSON only.`;

export function createAiPlanner(model: ReasoningModel, onFallback?: (why: string) => void): Planner {
  return {
    async plan(settings: ResearchSettings): Promise<ResearchPlan> {
      const base = await rulePlanner.plan(settings);
      if (!settings.objective.trim()) return base;
      const r = await runModelLoop(model, {
        task: "plan",
        instructions: PLAN_INSTRUCTIONS,
        input: JSON.stringify({ objective: settings.objective, location: settings.location, category: settings.category, targetCount: settings.targetCount }),
        output: { name: "plan_adjustment", schema: planAdjustmentSchema },
        maxSteps: 2,
      });
      if (!r.ok) {
        onFallback?.(r.error);
        return base;
      }
      // Code-owned limits (budget, depth, concurrency) stay as the rules set them.
      return researchPlanSchema.parse({
        ...base,
        emphasis: r.data.emphasis,
        qualifyThreshold: r.data.qualifyThreshold,
        summary: `${base.summary} Focus: ${r.data.interpretation}`,
      });
    },
  };
}

/* =====================================================================
 * 2. Investigator: the model chooses tools for unclear businesses
 * ===================================================================== */

export const investigationSchema = z.object({
  verdict: z.enum(["has_website", "no_website", "still_unclear"]),
  url: z.string().nullable(),
  reasoning: z.string().min(5).max(500),
});
export type Investigation = z.infer<typeof investigationSchema>;

const INVESTIGATE_INSTRUCTIONS = `You investigate whether a local business has its own working website.
You get the evidence gathered so far. Use the tools to resolve the doubt:
- check_website loads a URL and reports if it works, is parked, and mentions the business.
- search_web searches with your own query (try name + city, name + phone, or the alternative domains).
- check_socials looks for the business's social profiles and links in their bios.
Use only what the tools return. Do not guess URLs as facts; check them.
Directory and review sites (BusinessList, Tripadvisor, Facebook pages) are not the business's own website.
When done, reply with JSON: verdict ("has_website" only with a URL a tool confirmed loads; "no_website"; or "still_unclear"), url, and a short reasoning.`;

/** What the investigator's tools do, wired up by the orchestrator. */
export interface InvestigatorHooks {
  checkWebsite(url: string): Promise<unknown>;
  searchWeb(query: string): Promise<unknown>;
  checkSocials(): Promise<unknown>;
}

export async function investigateBusiness(
  model: ReasoningModel,
  business: Business,
  notes: BusinessNotes,
  hooks: InvestigatorHooks,
  opts: { maxSteps?: number; onStep?: (detail: string) => void } = {},
) {
  const tools: LoopTool[] = [
    { name: "check_website", description: "Load a URL and report whether it works and belongs to the business.", parameters: z.object({ url: z.string().url() }), run: (a) => hooks.checkWebsite((a as { url: string }).url) },
    { name: "search_web", description: "Web search with a custom query.", parameters: z.object({ query: z.string().min(2).max(200) }), run: (a) => hooks.searchWeb((a as { query: string }).query) },
    { name: "check_socials", description: "Find social profiles and website links in their bios.", parameters: z.object({}), run: () => hooks.checkSocials() },
  ];
  const input = JSON.stringify({
    business: { name: business.name, category: business.category, city: business.city, address: business.address, phone: business.phone },
    evidence: business.website.evidence.map((e) => ({ source: e.source, finding: e.finding, supports: e.supports })),
    alternativeDomains: business.website.alternativeDomains,
    alreadyChecked: notes.checks.map((c) => ({ url: c.url, result: c.result ? { reachable: c.result.reachable, parked: c.result.parked, belongsToBusiness: c.result.belongsToBusiness } : "check failed" })),
  });
  return runModelLoop(model, {
    task: "investigate",
    instructions: INVESTIGATE_INSTRUCTIONS,
    input,
    tools,
    output: { name: "investigation", schema: investigationSchema },
    maxSteps: opts.maxSteps ?? 5,
    onStep: (e) => opts.onStep?.(`${e.kind}: ${e.detail}`),
  });
}

const host = (u: string) => {
  try {
    return new URL(u.startsWith("http") ? u : `https://${u}`).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
};

/**
 * Result validation. The rules re-run on everything now known; the model's
 * verdict is only accepted where the evidence backs it.
 */
export function acceptInvestigation(answer: Investigation | null, notes: BusinessNotes, checks: UrlCheck[], now: string): { decision: WebsiteDecision; outcome: "rules_resolved" | "ai_accepted" | "ai_rejected" | "unresolved" } {
  const decision = decideWebsite(notes, checks, now);
  const note = (supports: "has_website" | "no_website" | "inconclusive", finding: string) => {
    decision.website.evidence.push({ source: "AI review", finding, supports, checkedAt: now });
    if (!decision.website.sourcesInvestigated.includes("AI review")) decision.website.sourcesInvestigated.push("AI review");
  };

  if (decision.verdict !== "inconclusive") {
    if (answer) note(answer.verdict === decision.verdict ? decision.verdict : "inconclusive", answer.verdict === decision.verdict ? answer.reasoning : `AI said ${answer.verdict}; the evidence rules decided ${decision.verdict}. ${answer.reasoning}`);
    return { decision, outcome: "rules_resolved" };
  }
  if (!answer) return { decision, outcome: "unresolved" };

  if (answer.verdict === "has_website" && answer.url) {
    const proof = checks.find((c) => host(c.url) === host(answer.url!) && c.result?.reachable && !c.result.parked && c.result.belongsToBusiness !== "no");
    if (proof?.result) {
      const url = proof.result.finalUrl ?? proof.url;
      note("has_website", answer.reasoning);
      decision.verdict = "has_website";
      decision.website.url = url;
      decision.website.confidence = "medium";
      decision.website.alternativeDomains = decision.website.alternativeDomains.filter((d) => d !== host(url));
      decision.auditUrl = url;
      decision.https = proof.result.https;
      return { decision, outcome: "ai_accepted" };
    }
    note("inconclusive", `AI claimed ${answer.url}, but no tool confirmed it loads. Rejected. ${answer.reasoning}`);
    return { decision, outcome: "ai_rejected" };
  }
  if (answer.verdict === "no_website") {
    note("inconclusive", `AI suggested no website, but not enough sources agree. ${answer.reasoning}`);
    return { decision, outcome: "ai_rejected" };
  }
  note("inconclusive", answer.reasoning);
  return { decision, outcome: "unresolved" };
}

/* =====================================================================
 * 3. Pitch finding: one personal sentence from numbered verified facts
 * ===================================================================== */

export const findingSchema = z.object({
  finding: z.string().min(10).max(320),
  factIds: z.array(z.number().int()).min(1),
});

const FINDING_INSTRUCTIONS = `Write ONE or TWO short, friendly sentences for a sales message to a local business owner, describing what was found about their online presence.
Use only the numbered facts given. Do not add numbers, claims or names that are not in those facts. No greeting, no sign-off, no pitch: just the finding.
Reply with JSON: finding, and factIds (the numbers of the facts you used).`;

export function factsFor(b: Business, audit: WebsiteAudit | null): string[] {
  const facts: string[] = [`${b.name} is a ${b.category.toLowerCase()} business in ${b.city}`];
  if (b.website.status === "no_website") facts.push(`No website was found after checking ${b.website.sourcesInvestigated.length} sources`);
  else if (b.website.url) facts.push(`Website: ${b.website.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}`);
  else if (b.website.status === "needs_verification") facts.push("Whether a working website exists could not be confirmed");
  if (b.googleRating && b.reviewCount) facts.push(`Google rating ${b.googleRating} from ${b.reviewCount} reviews`);
  if (b.socials.length) facts.push(`Active on ${b.socials.map((s) => s.network).join(" and ")}`);
  if (audit?.overallScore != null) {
    facts.push(`Website audit score ${audit.overallScore}/100`);
    for (const c of [...audit.categories].filter((c) => c.score != null).sort((x, y) => (x.score ?? 0) - (y.score ?? 0)).slice(0, 2)) facts.push(`${c.label} scored ${c.score}/100`);
    for (const m of audit.metrics.filter((m) => !m.ok).slice(0, 2)) facts.push(`${m.label}: ${m.value} (target ${m.target})`);
  }
  return facts;
}

/** Every number in the sentence must appear in a cited fact. */
export function findingIsGrounded(finding: string, cited: string[]): boolean {
  const allowed = cited.join(" ");
  return (finding.match(/\d+(?:\.\d+)?/g) ?? []).every((n) => allowed.includes(n));
}

export async function writeFinding(model: ReasoningModel, b: Business, audit: WebsiteAudit | null): Promise<{ finding: string; basedOn: string[] } | null> {
  const facts = factsFor(b, audit);
  const r = await runModelLoop(model, {
    task: "pitch_finding",
    instructions: FINDING_INSTRUCTIONS,
    input: JSON.stringify({ facts: facts.map((text, i) => ({ id: i + 1, text })) }),
    output: { name: "finding", schema: findingSchema },
    maxSteps: 2,
  });
  if (!r.ok) return null;
  if (r.data.factIds.some((id) => id < 1 || id > facts.length)) return null;
  const cited = [...new Set(r.data.factIds)].map((id) => facts[id - 1]);
  if (!findingIsGrounded(r.data.finding, cited)) return null;
  return { finding: r.data.finding, basedOn: cited };
}
