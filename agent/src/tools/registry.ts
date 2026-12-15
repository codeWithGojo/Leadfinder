/**
 * Tool registry and runner.
 *
 * The names, descriptions and schemas are fixed here. The implementations are
 * passed in, so fake tools (for testing) and real tools (Places API etc.)
 * are interchangeable. Every call goes through runTool, which:
 *   1. validates the input (bad input is a bug: never retried)
 *   2. runs the tool with a timeout
 *   3. retries transient failures with exponential backoff
 *   4. validates the output (a malformed reply counts as a failed attempt)
 */
import { z } from "zod";
import * as S from "./schemas";
import type { ResearchMemory } from "../engine/memory";
import type { Business, WebsiteAudit } from "../../../src/types/index";

export interface ToolContext {
  jobId: string;
  memory: ResearchMemory;
  signal: AbortSignal;
  /** Present when a model is configured: writes the personal pitch sentence. */
  writeFinding?: (business: Business, audit: WebsiteAudit | null) => Promise<{ finding: string; basedOn: string[] } | null>;
}

/** Throw this from a tool to say whether trying again could help. */
export class ToolError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "ToolError";
  }
}

type Impl<I extends z.ZodType, O extends z.ZodType> = (input: z.infer<I>, ctx: ToolContext) => Promise<z.input<O>>;

/** What the backend developers implement. One function per tool. */
export interface ToolImplementations {
  discover_businesses: Impl<typeof S.discoverInput, typeof S.discoverOutput>;
  search_business_online: Impl<typeof S.searchInput, typeof S.searchOutput>;
  verify_website: Impl<typeof S.verifyInput, typeof S.verifyOutput>;
  find_social_profiles: Impl<typeof S.socialsInput, typeof S.socialsOutput>;
  audit_website: Impl<typeof S.auditInput, typeof S.auditOutput>;
  calculate_opportunity_score: Impl<typeof S.scoreInput, typeof S.scoreOutput>;
  generate_sales_pitch: Impl<typeof S.pitchInput, typeof S.pitchOutput>;
  save_qualified_lead: Impl<typeof S.saveLeadInput, typeof S.saveLeadOutput>;
}
export type ToolName = keyof ToolImplementations;

/** Validated output type of each tool. */
export interface ToolOutputs {
  discover_businesses: z.infer<typeof S.discoverOutput>;
  search_business_online: z.infer<typeof S.searchOutput>;
  verify_website: z.infer<typeof S.verifyOutput>;
  find_social_profiles: z.infer<typeof S.socialsOutput>;
  audit_website: z.infer<typeof S.auditOutput>;
  calculate_opportunity_score: z.infer<typeof S.scoreOutput>;
  generate_sales_pitch: z.infer<typeof S.pitchOutput>;
  save_qualified_lead: z.infer<typeof S.saveLeadOutput>;
}

interface ToolSpec {
  description: string;
  /** deterministic = measurements and scoring; ai = interpretation and writing */
  kind: "deterministic" | "ai" | "data";
  input: z.ZodType;
  output: z.ZodType;
  timeoutMs: number;
  maxAttempts: number;
}

export const TOOL_SPECS: Record<ToolName, ToolSpec> = {
  discover_businesses: { description: "Find businesses of a category in a location (Google Places).", kind: "data", input: S.discoverInput, output: S.discoverOutput, timeoutMs: 15_000, maxAttempts: 3 },
  search_business_online: { description: "Web-search a business by name, city and phone to find its own site or mentions.", kind: "data", input: S.searchInput, output: S.searchOutput, timeoutMs: 15_000, maxAttempts: 3 },
  verify_website: { description: "Load a URL and report whether it works, is parked, and belongs to the business.", kind: "deterministic", input: S.verifyInput, output: S.verifyOutput, timeoutMs: 25_000, maxAttempts: 2 },
  find_social_profiles: { description: "Find the business's social profiles and any website links in their bios.", kind: "data", input: S.socialsInput, output: S.socialsOutput, timeoutMs: 15_000, maxAttempts: 3 },
  audit_website: { description: "Measure a site's performance, mobile, SEO and security; AI assesses design.", kind: "deterministic", input: S.auditInput, output: S.auditOutput, timeoutMs: 90_000, maxAttempts: 2 },
  calculate_opportunity_score: { description: "Score 0-100 how good a sales opportunity this business is, with reasons.", kind: "deterministic", input: S.scoreInput, output: S.scoreOutput, timeoutMs: 5_000, maxAttempts: 1 },
  generate_sales_pitch: { description: "Draft WhatsApp, email and SMS pitches from verified facts only. Never sends.", kind: "ai", input: S.pitchInput, output: S.pitchOutput, timeoutMs: 30_000, maxAttempts: 2 },
  save_qualified_lead: { description: "Store a business as a qualified lead for this research run.", kind: "data", input: S.saveLeadInput, output: S.saveLeadOutput, timeoutMs: 10_000, maxAttempts: 3 },
};

export type ToolResult<T> =
  | { ok: true; data: T; attempts: number; ms: number }
  | { ok: false; error: string; retryable: boolean; attempts: number; ms: number };

export interface ToolRunnerOptions {
  /** Base delay for backoff; tests set this to ~0. */
  backoffMs?: number;
  onCall?: (e: { tool: ToolName; attempt: number; ok: boolean; ms: number; error?: string }) => void;
}

export function createToolRunner(impl: ToolImplementations, opts: ToolRunnerOptions = {}) {
  const backoff = opts.backoffMs ?? 500;
  let calls = 0;

  async function runTool<N extends ToolName>(
    name: N,
    rawInput: unknown,
    ctx: ToolContext,
  ): Promise<ToolResult<ToolOutputs[N]>> {
    const spec = TOOL_SPECS[name];
    const started = Date.now();

    const parsedIn = spec.input.safeParse(rawInput);
    if (!parsedIn.success) {
      return { ok: false, error: `Invalid input for ${name}: ${z.prettifyError(parsedIn.error)}`, retryable: false, attempts: 0, ms: 0 };
    }

    let lastError = "unknown error";
    let retryable = true;
    for (let attempt = 1; attempt <= spec.maxAttempts; attempt++) {
      if (ctx.signal.aborted) return { ok: false, error: "Cancelled", retryable: false, attempts: attempt - 1, ms: Date.now() - started };
      calls++;
      const t0 = Date.now();
      try {
        const fn = impl[name] as (i: unknown, c: ToolContext) => Promise<unknown>;
        const raw = await withTimeout(fn(parsedIn.data, ctx), spec.timeoutMs, name);
        const parsedOut = spec.output.safeParse(raw);
        if (!parsedOut.success) throw new ToolError(`${name} returned a malformed result: ${z.prettifyError(parsedOut.error)}`, true);
        opts.onCall?.({ tool: name, attempt, ok: true, ms: Date.now() - t0 });
        return { ok: true, data: parsedOut.data as ToolOutputs[N], attempts: attempt, ms: Date.now() - started };
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
        retryable = err instanceof ToolError ? err.retryable : true;
        opts.onCall?.({ tool: name, attempt, ok: false, ms: Date.now() - t0, error: lastError });
        if (!retryable || attempt === spec.maxAttempts) break;
        await sleep(backoff * 2 ** (attempt - 1) * (0.75 + Math.random() * 0.5), ctx.signal);
      }
    }
    return { ok: false, error: lastError, retryable, attempts: spec.maxAttempts, ms: Date.now() - started };
  }

  return { runTool, callCount: () => calls };
}
export type ToolRunner = ReturnType<typeof createToolRunner>;

function withTimeout<T>(p: Promise<T>, ms: number, name: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new ToolError(`${name} timed out after ${ms}ms`, true)), ms);
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    );
  });
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), resolve()), { once: true });
  });
}
