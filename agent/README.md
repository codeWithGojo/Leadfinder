# LocalLead agent engine

The research and intelligence engine behind LocalLead. It runs a research job
through fixed stages, calls tools, records evidence and returns results in the
shapes the frontend already uses (`src/types/index.ts`).

```
npm run agent:demo     # watch a full run on fake tools
npm run agent:test     # run the tests
```

Demo options: `--location "Lekki, Lagos" --category salons --count 30 --depth quick|standard|deep --no-audits --fail 0.3 --pause --cancel`

## How it works

Our code owns the flow; tools do the work; the model (coming next) makes
judgement calls inside a stage. It doesn't run the whole loop.

| Stage | What happens |
|---|---|
| planning | Settings → a plan (page size, tool budget, verification depth, threshold). `rulePlanner` now; an OpenAI planner later, held to `researchPlanSchema`. |
| discovering | Pages through `discover_businesses`. Drops anything outside the requested place and reports it. If fewer are found than asked for, it says so and never widens the area. |
| investigating | `search_business_online` + `find_social_profiles` per business. |
| verifying | Checks every URL found (listing, search, social bios, then guessed domains) with `verify_website`. `decideWebsite` applies the rule: **no_website needs 3+ agreeing sources**; anything unclear is `needs_verification`. |
| auditing | `audit_website` on confirmed sites. Findings carry `origin: measured / ai`. |
| ranking | `calculate_opportunity_score` (reuses `src/lib/scoring.ts`), qualifies leads at score ≥ 50, `save_qualified_lead`. |

Every tool call is validated with Zod on the way in and out, retried with
backoff if the failure is transient, and capped by a per-job tool budget.
Pause and cancel are checked before every call. A cancelled job keeps
partial results, the same as the frontend mock.

## Files

```
agent/src/
  tools/schemas.ts      Zod contracts for the 8 tools  ← agree these with backend
  tools/registry.ts     Tool specs + runner (validation, timeout, retries)
  tools/builtin.ts      Pure tools: scoring, template pitch, save; presence score
  tools/fake.ts         Fake world for testing (flaky on purpose)
  engine/orchestrator.ts  The stage loop, job state, pause/resume/cancel
  engine/verify.ts      Deterministic website verdict
  engine/location.ts    Location guard
  engine/planner.ts     Planner interface + rule planner
  engine/memory.ts      Per-job research memory (→ Supabase)
  run-demo.ts           Terminal demo
agent/tests/engine.test.ts
```

## For backend developers

A real tool is one function in `ToolImplementations` (`tools/registry.ts`):
take the input from `tools/schemas.ts`, return the output shape, and throw
`new ToolError(message, retryable)` on failure. Model-facing tools take a
`businessId`, never a whole object.

The engine's methods match the research part of `LocalLeadApi`
(`startResearch`, `getResearchJob`, `listResearchJobs`, `pause/resume/cancelResearch`),
so `src/lib/api/live.ts` can call it through an API route.

## Next

1. OpenAI Responses API: planner from the free-text objective; AI judgement on
   inconclusive websites; AI-written `{{finding}}` in pitches (still with `basedOn`).
2. Real tools: Places discovery and website verification first.
3. Supabase-backed memory and job rows, so jobs survive restarts.
4. OpenTelemetry spans per stage and tool call (`onCall` hook is ready).
5. BullMQ worker once jobs need to outlive a request.
