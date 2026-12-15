/**
 * Tools that are pure logic over research memory, the same in tests and in
 * production: scoring, the template version of the pitch, and saving to
 * memory. The fake/real split only applies to tools that touch the outside
 * world.
 */
import type { Business, PitchTemplate, WebsiteAudit } from "../../../src/types/index";
import { scoreBreakdown } from "../../../src/lib/scoring";
import { pitchVariables, renderTemplate } from "../../../src/lib/pitch";
import { DEFAULT_PITCH_TEMPLATES } from "../../../src/config/pitch-templates";
import type { ToolImplementations } from "./registry";

export const builtinTools: Pick<ToolImplementations, "calculate_opportunity_score" | "generate_sales_pitch" | "save_qualified_lead"> = {
  async calculate_opportunity_score({ businessId }, { memory }) {
    const { business } = memory.get(businessId);
    return scoreBreakdown(business, memory.audits.get(businessId) ?? null);
  },

  // Template fills the message; with a model configured, the AI writes the
  // {{finding}} sentence from verified facts (see ai/agents.ts writeFinding).
  async generate_sales_pitch({ businessId, service, tone }, { memory, writeFinding }) {
    const { business } = memory.get(businessId);
    const audit = memory.audits.get(businessId) ?? null;
    const template: PitchTemplate | undefined = DEFAULT_PITCH_TEMPLATES.find((t) => t.service === service);
    if (!template) throw new Error(`No template for service "${service}"`);
    let { vars, basedOn } = pitchVariables(business, audit, tone);
    // AI writes the personal sentence; if it fails the grounding check, the template sentence stays.
    const ai = writeFinding ? await writeFinding(business, audit) : null;
    if (ai) {
      vars = { ...vars, finding: ai.finding, rating_line: "" };
      basedOn = ai.basedOn;
    }
    return { businessId, service, tone, ...renderTemplate(template, vars), generatedAt: new Date().toISOString(), basedOn };
  },

  // In memory for now; becomes an insert into Supabase.
  async save_qualified_lead({ businessId }, { memory }) {
    memory.get(businessId);
    memory.qualified.add(businessId);
    return { saved: true, businessId };
  },
};

/** 0-100: how strong the business's online presence is today. Deterministic. */
export function presenceScore(b: Business, audit: WebsiteAudit | null): number {
  const site =
    b.website.status === "no_website" ? 0
    : b.website.url ? (audit?.overallScore != null ? Math.round(audit.overallScore * 0.5) : 30)
    : 10;
  const socials = Math.min(25, b.socials.length * 10);
  const reviews = Math.round(((b.googleRating ?? 0) / 5) * Math.min(1, (b.reviewCount ?? 0) / 100) * 25);
  return Math.min(100, site + socials + reviews);
}
