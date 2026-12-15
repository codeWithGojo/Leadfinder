/**
 * The research engine.
 *
 * Our code owns the stages: plan → discover → investigate → verify → audit →
 * rank. Inside each stage it calls tools, records evidence and updates the
 * ResearchJob the frontend polls (same shape as src/types ResearchJob).
 * Between every step it checks for pause and cancel.
 *
 * The public methods mirror the research part of LocalLeadApi
 * (src/lib/api/contract.ts), so live.ts can call straight into this.
 */
import type {
  Business,
  PitchService,
  PitchSet,
  PitchTone,
  ResearchEvent,
  ResearchJob,
  ResearchSettings,
  ResearchStage,
  WebsiteAudit,
} from "../../../src/types/index";
import { researchSettingsSchema } from "../tools/schemas";
import { createToolRunner, type ToolImplementations, type ToolName, type ToolOutputs, type ToolResult } from "../tools/registry";
import { presenceScore } from "../tools/builtin";
import { ResearchMemory } from "./memory";
import { rulePlanner, type Planner, type ResearchPlan } from "./planner";
import { isInLocation } from "./location";
import { candidateUrls, decideWebsite, type UrlCheck, type WebsiteDecision } from "./verify";
import type { ReasoningModel } from "../ai/model";
import { acceptInvestigation, createAiPlanner, investigateBusiness, writeFinding } from "../ai/agents";

class Cancelled extends Error {}

/** Pause/cancel switch for one job. checkpoint() is called between steps. */
class JobControl {
  readonly abort = new AbortController();
  private pausedWait: { promise: Promise<void>; release: () => void } | null = null;

  get paused() {
    return this.pausedWait !== null;
  }
  pause() {
    if (this.pausedWait) return;
    let release!: () => void;
    const promise = new Promise<void>((r) => (release = r));
    this.pausedWait = { promise, release };
  }
  resume() {
    this.pausedWait?.release();
    this.pausedWait = null;
  }
  cancel() {
    this.abort.abort();
    this.resume();
  }
  async checkpoint() {
    if (this.abort.signal.aborted) throw new Cancelled();
    while (this.pausedWait) await this.pausedWait.promise;
    if (this.abort.signal.aborted) throw new Cancelled();
  }
}

interface JobState {
  job: ResearchJob;
  control: JobControl;
  memory: ResearchMemory;
  done: Promise<void>;
  decisions: Map<string, WebsiteDecision>;
}

export interface EngineOptions {
  tools: ToolImplementations;
  /** Optional AI model. Without it the engine runs on rules alone. */
  model?: ReasoningModel;
  /** Overrides the planner (default: AI planner if a model is set, else rules). */
  planner?: Planner;
  /** Max unclear businesses the AI investigates per job. Default 15. */
  maxAiInvestigations?: number;
  /** Retry backoff base; tests pass 0. */
  backoffMs?: number;
  /** Called on every job change, e.g. to write the row to Supabase later. */
  onUpdate?: (job: ResearchJob) => void;
}

const STOPPED_MSG = "Job stopped by user before completion. Partial results were kept.";
/** Tools that cost nothing external, so they don't count against the budget. */
const FREE_TOOLS = new Set<ToolName>(["calculate_opportunity_score", "save_qualified_lead", "generate_sales_pitch"]);

export function createAgentEngine(opts: EngineOptions) {
  const jobs = new Map<string, JobState>();
  let seq = 0;

  const snapshot = (j: ResearchJob): ResearchJob => structuredClone(j);
  const must = (id: string) => {
    const s = jobs.get(id);
    if (!s) throw new Error("Job not found");
    return s;
  };

  async function startResearch(settings: ResearchSettings): Promise<ResearchJob> {
    const s = researchSettingsSchema.parse(settings) as ResearchSettings;
    const now = new Date().toISOString();
    const job: ResearchJob = {
      id: `job_${Date.now().toString(36)}_${(seq++).toString(36)}`,
      settings: s,
      status: "queued",
      stage: "planning",
      counts: { discovered: 0, investigated: 0, verified: 0, audited: 0, remaining: 0 },
      events: [],
      createdAt: now,
      updatedAt: now,
      error: null,
      resultBusinessIds: [],
    };
    const state: JobState = { job, control: new JobControl(), memory: new ResearchMemory(), done: Promise.resolve(), decisions: new Map() };
    jobs.set(job.id, state);
    // Runs in the background. Later this becomes a BullMQ worker picking up the job.
    state.done = run(state);
    return snapshot(job);
  }

  async function run(state: JobState) {
    const { job, control, memory } = state;
    let eventSeq = 0;
    const touch = () => {
      job.updatedAt = new Date().toISOString();
      opts.onUpdate?.(snapshot(job));
    };
    const emit = (kind: ResearchEvent["kind"], message: string, businessName?: string) => {
      job.events.push({ id: `${job.id}_e${eventSeq++}`, at: new Date().toISOString(), stage: job.stage, message, kind, ...(businessName ? { businessName } : {}) });
      touch();
    };
    const enter = async (stage: ResearchStage) => {
      await control.checkpoint();
      job.stage = stage;
      touch();
    };

    const runner = createToolRunner(opts.tools, { backoffMs: opts.backoffMs });
    const ctx = { jobId: job.id, memory, signal: control.abort.signal };
    let plan!: ResearchPlan;
    let budgetHit = false;
    let paidCalls = 0;
    let modelCalls = 0;

    // Every model call is counted against the plan's model budget.
    const model: ReasoningModel | undefined = opts.model && {
      name: opts.model.name,
      step: async (req) => {
        await control.checkpoint();
        if (plan && modelCalls >= plan.maxModelCalls) throw new Error(`Model budget of ${plan.maxModelCalls} calls reached`);
        modelCalls++;
        return opts.model!.step(req);
      },
    };
    const planner: Planner = opts.planner ?? (model ? createAiPlanner(model, (why) => emit("warning", `AI planner unavailable (${why}). Using the rule-based plan.`)) : rulePlanner);

    /** Every tool call goes through here: budget check, then validated + retried call. */
    async function call<N extends ToolName>(name: N, input: unknown): Promise<ToolResult<ToolOutputs[N]>> {
      await control.checkpoint(); // pause/cancel take effect before every call, not just between businesses
      if (!FREE_TOOLS.has(name)) {
        if (paidCalls >= plan.maxToolCalls) {
          if (!budgetHit) emit("warning", `Tool budget of ${plan.maxToolCalls} calls reached. Finishing with what has been found so far.`);
          budgetHit = true;
          return { ok: false, error: "Tool budget reached", retryable: false, attempts: 0, ms: 0 };
        }
        paidCalls++;
      }
      return runner.runTool(name, input, ctx);
    }

    /** Run fn over items, a few at a time, stopping new work if paused/cancelled/out of budget. */
    async function eachBusiness(items: Business[], fn: (b: Business) => Promise<void>) {
      let i = 0;
      const worker = async () => {
        while (i < items.length && !budgetHit) {
          const b = items[i++];
          await control.checkpoint();
          await fn(b);
        }
      };
      await Promise.all(Array.from({ length: Math.min(plan.concurrency, items.length) }, worker));
    }

    try {
      job.status = "processing";

      /* ---------- 1. planning ---------- */
      await enter("planning");
      plan = await planner.plan(job.settings);
      emit("info", `Plan: ${plan.summary}`);

      /* ---------- 2. discovering ---------- */
      await enter("discovering");
      const { location, category, targetCount } = job.settings;
      let pageToken: string | null = null;
      const outside = new Map<string, number>();
      do {
        await control.checkpoint();
        const r: ToolResult<ToolOutputs["discover_businesses"]> = await call("discover_businesses", { location, category, limit: plan.pageSize, pageToken });
        if (!r.ok) {
          if (memory.businesses.size === 0) throw new Error(`Discovery failed: ${r.error}`);
          emit("warning", `Discovery stopped early: ${r.error}`);
          break;
        }
        for (const c of r.data.businesses) {
          if (memory.businesses.size >= targetCount) break;
          if (memory.businesses.has(c.placeId)) continue;
          if (!isInLocation(c, location)) {
            outside.set(c.city, (outside.get(c.city) ?? 0) + 1);
            continue;
          }
          memory.addCandidate(c);
          job.counts.discovered = memory.businesses.size;
          emit("found", `Found ${c.name}${c.googleRating ? ` (${c.googleRating}★, ${c.reviewCount} reviews)` : ""}`, c.name);
        }
        pageToken = r.data.nextPageToken;
      } while (pageToken && memory.businesses.size < targetCount);

      if (outside.size) {
        const where = [...outside].map(([city, n]) => `${n} in ${city}`).join(", ");
        emit("warning", `Skipped results outside ${location}: ${where}.`);
      }
      const found = memory.businesses.size;
      if (found === 0) {
        emit("warning", `No ${category} found in ${location}. The search area was not widened.`);
        return finish();
      }
      if (found < targetCount) emit("warning", `Only found ${found} of ${targetCount} ${category} in ${location}. The search area was not widened.`);
      job.counts.remaining = found;

      /* ---------- 3. investigating ---------- */
      await enter("investigating");
      await eachBusiness(memory.all(), async (b) => {
        const { notes } = memory.get(b.id);
        const [search, socials] = await Promise.all([call("search_business_online", { businessId: b.id }), call("find_social_profiles", { businessId: b.id })]);
        if (search.ok) notes.search = search.data;
        else notes.failures.push(`search_business_online: ${search.error}`);
        if (socials.ok) {
          notes.socials = socials.data;
          b.socials = socials.data.profiles;
        } else notes.failures.push(`find_social_profiles: ${socials.error}`);
        if (!search.ok && !socials.ok) emit("error", `Couldn't research ${b.name} online. Will mark it unverified.`, b.name);
        b.lastInvestigatedAt = new Date().toISOString();
        notes.completedStage = "investigating";
        job.counts.investigated++;
        touch();
      });

      /* ---------- 4. verifying ---------- */
      await enter("verifying");
      await eachBusiness(memory.all(), async (b) => {
        const { notes } = memory.get(b.id);
        const checks: UrlCheck[] = [];
        for (const { origin, url } of candidateUrls(notes, plan.verificationDepth)) {
          const r = await call("verify_website", { businessId: b.id, url });
          if (!r.ok) notes.failures.push(`verify_website ${url}: ${r.error}`);
          checks.push({ origin, url, result: r.ok ? r.data : null });
        }
        notes.checks = checks;
        const d = decideWebsite(notes, checks, new Date().toISOString());
        state.decisions.set(b.id, d);
        b.website = d.website;
        notes.evidence = d.website.evidence;
        notes.completedStage = "verifying";
        job.counts.verified++;
        job.counts.remaining = Math.max(0, found - job.counts.verified);
        const msg =
          d.verdict === "has_website" ? `Website confirmed: ${d.auditUrl}`
          : d.verdict === "no_website" ? `No website. ${d.website.sourcesInvestigated.length} sources agree.`
          : `Couldn't confirm a website either way. Needs a manual check.`;
        emit(d.verdict === "inconclusive" ? "warning" : "verified", msg, b.name);
      });

      /* ---------- 4b. AI review of unclear businesses ---------- */
      const unclear = memory.all().filter((b) => state.decisions.get(b.id)?.verdict === "inconclusive");
      if (model && unclear.length && !budgetHit) {
        const limit = opts.maxAiInvestigations ?? 15;
        emit("info", `AI is investigating ${Math.min(limit, unclear.length)} unclear business${unclear.length === 1 ? "" : "es"}.`);
        for (const b of unclear.slice(0, limit)) {
          await control.checkpoint();
          if (budgetHit) break;
          const { notes } = memory.get(b.id);
          const r = await investigateBusiness(model, b, notes, {
            checkWebsite: async (url) => {
              const v = await call("verify_website", { businessId: b.id, url });
              notes.checks.push({ origin: "ai_lookup", url, result: v.ok ? v.data : null });
              return v.ok ? v.data : { error: v.error };
            },
            searchWeb: async (query) => {
              const s = await call("search_business_online", { businessId: b.id, query });
              if (!s.ok) return { error: s.error };
              notes.search = notes.search
                ? { results: [...notes.search.results, ...s.data.results], possibleOfficialDomains: [...new Set([...notes.search.possibleOfficialDomains, ...s.data.possibleOfficialDomains])] }
                : s.data;
              return s.data;
            },
            checkSocials: async () => {
              const so = await call("find_social_profiles", { businessId: b.id });
              if (!so.ok) return { error: so.error };
              notes.socials = so.data;
              b.socials = so.data.profiles;
              return so.data;
            },
          });
          const { decision, outcome } = acceptInvestigation(r.ok ? r.data : null, notes, notes.checks, new Date().toISOString());
          state.decisions.set(b.id, decision);
          b.website = decision.website;
          notes.evidence = decision.website.evidence;
          const msg =
            outcome === "ai_accepted" ? `AI found a working site: ${decision.auditUrl}`
            : outcome === "rules_resolved" ? `Resolved after follow-up checks: ${decision.verdict === "has_website" ? `website ${decision.auditUrl}` : "no website"}.`
            : outcome === "ai_rejected" ? "AI's answer wasn't backed by the evidence, so it was rejected. Still needs a manual check."
            : r.ok ? `Still unclear: ${r.data.reasoning}` : `AI review failed (${r.error}). Still needs a manual check.`;
          emit(outcome === "ai_accepted" || outcome === "rules_resolved" ? "verified" : "warning", msg, b.name);
        }
      }

      /* ---------- 5. auditing ---------- */
      await enter("auditing");
      const withSite = memory.all().filter((b) => state.decisions.get(b.id)?.verdict === "has_website");
      if (!plan.runAudits) emit("info", "Audits are off for this run.");
      else if (!withSite.length) emit("info", "No websites to audit.");
      else {
        await eachBusiness(withSite, async (b) => {
          const url = state.decisions.get(b.id)!.auditUrl!;
          const r = await call("audit_website", { businessId: b.id, url });
          if (r.ok) {
            const audit = r.data as WebsiteAudit;
            memory.audits.set(b.id, audit);
            b.hasAudit = true;
            job.counts.audited++;
            emit("audit", `Audited ${url}: ${audit.overallScore ?? "?"}/100`, b.name);
          } else {
            memory.get(b.id).notes.failures.push(`audit_website: ${r.error}`);
            emit("error", `Audit failed for ${url}: ${r.error}`, b.name);
          }
        });
      }

      /* ---------- 6. ranking ---------- */
      await enter("ranking");
      for (const b of memory.all()) {
        const d = state.decisions.get(b.id);
        const audit = memory.audits.get(b.id) ?? null;
        // Verification only says "a site exists"; the audit decides good vs needs work.
        if (d?.verdict === "has_website") {
          b.website.status = audit?.overallScore != null ? (audit.overallScore >= 75 ? "good" : "needs_improvement") : d.https === false ? "needs_improvement" : "good";
        }
        b.digitalPresenceScore = presenceScore(b, audit);
        const failed = memory.get(b.id).notes.failures.length > 0;
        b.researchConfidence = d ? (failed && d.website.confidence === "high" ? "medium" : failed ? "low" : d.website.confidence) : "low";
      }
      for (const b of memory.all()) {
        await control.checkpoint();
        const r = await call("calculate_opportunity_score", { businessId: b.id });
        if (r.ok) b.opportunityScore = r.data.total;
      }
      const ranked = memory.all().sort((a, z) => (z.opportunityScore ?? -1) - (a.opportunityScore ?? -1));
      for (const b of ranked) {
        if ((b.opportunityScore ?? 0) < plan.qualifyThreshold) continue;
        if (plan.emphasis === "no_website" && b.website.status !== "no_website" && b.website.status !== "needs_verification") continue;
        if (plan.emphasis === "needs_improvement" && b.website.status !== "needs_improvement") continue;
        await call("save_qualified_lead", { jobId: job.id, businessId: b.id, reason: `Opportunity score ${b.opportunityScore}, website: ${b.website.status}` });
      }
      job.resultBusinessIds = ranked.map((b) => b.id);
      const tally = (st: string) => ranked.filter((b) => b.website.status === st).length;
      emit(
        "info",
        `${memory.qualified.size} qualified of ${ranked.length}: ${tally("no_website")} with no website, ${tally("needs_improvement")} need improvement, ${tally("needs_verification")} need a manual check, ${tally("good")} already good. Tool calls: ${paidCalls}${model ? `, model calls: ${modelCalls}` : ""}.`,
      );
      return finish();
    } catch (err) {
      if (err instanceof Cancelled) {
        job.status = "failed";
        job.error = STOPPED_MSG;
        job.resultBusinessIds = memory.all().map((b) => b.id);
        emit("warning", "Stopped by user.");
        return;
      }
      job.status = "failed";
      job.error = err instanceof Error ? err.message : String(err);
      emit("error", `Research failed: ${job.error}`);
    }

    function finish() {
      job.stage = "done";
      job.status = "completed";
      job.counts.remaining = 0;
      emit("info", "Research complete.");
    }
  }

  return {
    startResearch,
    async getResearchJob(id: string) {
      const s = jobs.get(id);
      return s ? snapshot(s.job) : null;
    },
    async listResearchJobs() {
      return [...jobs.values()].map((s) => snapshot(s.job)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async pauseResearch(id: string) {
      const s = must(id);
      if (s.job.status === "processing" || s.job.status === "queued") {
        s.control.pause();
        s.job.status = "paused";
        s.job.updatedAt = new Date().toISOString();
      }
      return snapshot(s.job);
    },
    async resumeResearch(id: string) {
      const s = must(id);
      if (s.job.status === "paused") {
        s.job.status = "processing";
        s.control.resume();
        s.job.updatedAt = new Date().toISOString();
      }
      return snapshot(s.job);
    },
    async cancelResearch(id: string) {
      const s = must(id);
      if (s.job.status !== "completed" && s.job.status !== "failed") s.control.cancel();
      await s.done;
      return snapshot(s.job);
    },
    /** Resolves when the job finishes (for scripts and tests). */
    async waitFor(id: string) {
      await must(id).done;
      return snapshot(must(id).job);
    },
    /** Businesses from a job, best opportunity first. */
    async getResults(id: string) {
      const s = must(id);
      return s.job.resultBusinessIds.map((bid) => structuredClone(s.memory.get(bid).business));
    },
    async getAudit(jobId: string, businessId: string) {
      return structuredClone(must(jobId).memory.audits.get(businessId) ?? null);
    },
    async generatePitches(jobId: string, businessId: string, service: PitchService, tone: PitchTone): Promise<PitchSet> {
      const s = must(jobId);
      const runner = createToolRunner(opts.tools, { backoffMs: opts.backoffMs });
      const m = opts.model;
      const r = await runner.runTool(
        "generate_sales_pitch",
        { businessId, service, tone },
        { jobId, memory: s.memory, signal: new AbortController().signal, writeFinding: m ? (b, a) => writeFinding(m, b, a) : undefined },
      );
      if (!r.ok) throw new Error(r.error);
      return r.data as PitchSet;
    },
  };
}
export type AgentEngine = ReturnType<typeof createAgentEngine>;
