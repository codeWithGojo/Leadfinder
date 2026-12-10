/**
 * Planning: turn the user's settings into a concrete research plan.
 *
 * RulePlanner is plain code for now. An OpenAI-backed planner will implement
 * the same interface later (reading the free-text objective, e.g. "restaurants
 * that take bookings"), and its output must pass researchPlanSchema, so the
 * model can only choose values inside these limits.
 */
import { z } from "zod";
import type { ResearchSettings } from "../../../src/types/index";

export const researchPlanSchema = z.object({
  summary: z.string(),
  /** Discovery page size (Places returns at most 20 per page). */
  pageSize: z.number().int().min(1).max(20),
  /** Hard cap on tool calls for the whole job, so a run can't burn credit. */
  maxToolCalls: z.number().int().min(10).max(5000),
  /** How hard to look for a website before concluding there isn't one. */
  verificationDepth: z.enum(["quick", "standard", "deep"]),
  runAudits: z.boolean(),
  /** Opportunity score at or above which a business is saved as qualified. */
  qualifyThreshold: z.number().min(0).max(100),
  /** Which leads count as qualified: set by the AI planner from the objective. */
  emphasis: z.enum(["no_website", "needs_improvement", "any"]).default("any"),
  /** Hard cap on model calls for the whole job. */
  maxModelCalls: z.number().int().min(0).max(2000).default(60),
  /** Businesses researched in parallel. */
  concurrency: z.number().int().min(1).max(10),
});
export type ResearchPlan = z.infer<typeof researchPlanSchema>;

export interface Planner {
  plan(settings: ResearchSettings): Promise<ResearchPlan>;
}

export const rulePlanner: Planner = {
  async plan(s) {
    // Rough per-business cost: 2 investigate + up to 3 URL checks + 1 audit + 1 score + 1 save.
    const perBusiness = s.depth === "deep" ? 9 : s.depth === "standard" ? 8 : 6;
    const plan: ResearchPlan = {
      summary: `Find up to ${s.targetCount} ${s.category} in ${s.location}, check each for a website (${s.depth}), ${s.runAudits ? "audit the sites found" : "skip audits"}, then rank.`,
      pageSize: 20,
      maxToolCalls: Math.ceil(s.targetCount * perBusiness * 1.5) + 20,
      verificationDepth: s.depth,
      runAudits: s.runAudits,
      qualifyThreshold: 50,
      emphasis: "any",
      maxModelCalls: Math.min(2000, s.targetCount * 3 + 10),
      concurrency: s.depth === "quick" ? 5 : 3,
    };
    return researchPlanSchema.parse(plan);
  },
};
