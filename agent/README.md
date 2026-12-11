# LocalLead agent engine

The research and intelligence engine behind LocalLead. It runs a research job
through fixed stages, calls tools, records evidence and returns results in the
shapes the frontend already uses (`src/types/index.ts`).

```
npm run agent:demo     # watch a full run on fake tools
npm run agent:test     # run the tests
npm run agent:check -- https://somesite.com.ng "Business Name" "+234 803 000 0000"
npm run agent:audit -- https://somesite.com.ng [--pagespeed] [--city "Port Harcourt"] [--json]
```

Demo options: `--location "Lekki, Lagos" --category salons --count 30 --depth quick|standard|deep --no-audits --fail 0.3 --pause --cancel`

AI options: `--ai` (free fake model), `--openai` (real API), `--objective "restaurants with no website"`

Real tools: `--real` (real website checks and audits; business data still fake)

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

## The AI layer

Our code runs the loop; the model makes judgement calls inside it and is
checked every time. Three AI jobs (`ai/agents.ts`):

| Job | What the model does | What our code checks |
|---|---|---|
| Planner | Reads the free-text objective → emphasis + qualify threshold | Values must fit `researchPlanSchema`; budgets and depth stay code-owned. Any failure → rule plan. |
| Investigator | For "needs verification" businesses, **chooses tools** (check_website, search_web, check_socials) in a loop of up to 5 steps | The rules re-run on all evidence. "has_website" is accepted only if a tool confirmed that URL loads; "no_website" never overrides the 3-source rule. |
| Pitch finding | Writes the personal sentence from numbered verified facts, citing fact IDs | Every number must appear in the cited facts; otherwise the template sentence is used. `basedOn` = the cited facts. |

`ai/loop.ts` is the reasoning and execution loop: tool arguments are
validated before anything runs, errors go back to the model, a bad final
answer gets one retry, and the last step forces an answer. Model calls are
capped per job (`maxModelCalls`).

Models (`ai/model.ts` interface):
- `FakeModel`: free, scripted, used by tests and `--ai`.
- `OpenAIModel`: Responses API, stateless (`store: false`); our code holds the state.
  Put `OPENAI_API_KEY=...` (and optionally `OPENAI_MODEL=...`) in `.env.local`.
  Server-side only: never ship the key to the browser or the extension.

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
  ai/model.ts           Model interface (one step: tool calls or final answer)
  ai/loop.ts            Reasoning + execution loop
  ai/agents.ts          Planner, investigator, pitch writer + their validation
  ai/openai-model.ts    OpenAI Responses API model
  ai/fake-model.ts      Free scripted model
  tools/real/http.ts    Safe web loading shared by real tools (SSRF checks, limits)
  tools/real/           Real tools: verify-website.ts, audit-website.ts
  check-url.ts          Try verify_website on any URL
  audit-url.ts          Audit any URL
  run-demo.ts           Terminal demo
agent/tests/engine.test.ts   engine, rules, retries, pause/cancel
agent/tests/ai.test.ts       AI layer, incl. models that lie, loop or break
agent/tests/verify-website.test.ts  real website checker on a fake internet
agent/tests/audit-website.test.ts   real audit on a fake internet
```

## Real tools

| Tool | Status |
|---|---|
| verify_website | **Real** (`tools/real/verify-website.ts`). No API key. |
| audit_website | **Real** (`tools/real/audit-website.ts`). No API key; optional Google PageSpeed. |
| everything else | Fake for now |

`createToolSet()` gives the fake set with every finished real tool plugged in.

**verify_website** loads the URL (10s timeout, max 5 redirects, first 300 KB
only), falls back from https to http, and reports:
- `reachable`: a missing domain, refused connection or 4xx/5xx = no. 401/403/429
  (bot protection) = yes, ownership unknown.
- `parked`: for-sale/coming-soon/default-host text, or a redirect to a domain marketplace.
- `belongsToBusiness`: phone digits or full name on the page = yes; part of the
  name or too little text = unknown; a real page with neither = no.

Every host, including each redirect hop, is resolved first, and private or
internal addresses are refused, because URLs come from search results and the AI.
Timeouts are retried; "domain doesn't exist" is an answer, not an error.

**audit_website** loads the page plus up to 10 small extra requests
(robots.txt, sitemap.xml, http→https, favicon, 4 internal links) and checks
the TLS certificate. Weighted checks give each category a 0-100 score:
- Security: HTTPS, valid certificate and expiry, http→https redirect, HSTS, mixed content
- SEO: title, description, one H1, alt text, LocalBusiness schema, canonical, lang, robots, sitemap
- Mobile: device-width viewport, responsive CSS, no fixed-width layout
- Performance: server response, HTML size, compression, scripts, lazy images;
  with `pageSpeed` on, Google's mobile LCP, CLS and page weight too
- Conversion: tap-to-call, WhatsApp, contact form/email, address/map, hours, call to action
- Functionality: broken links, favicon, leftover template text
- Design & UX: `null` (left for the AI, never guessed)

Checks that can't be measured are left out of the score, not failed. Every
problem comes with a plain recommendation. Metric labels match what
`src/lib/scoring.ts` reads ("HTTPS / valid TLS", "Viewport meta tag",
"Largest Contentful Paint").

## For backend developers

A real tool is one function in `ToolImplementations` (`tools/registry.ts`):
take the input from `tools/schemas.ts`, return the output shape, and throw
`new ToolError(message, retryable)` on failure. Model-facing tools take a
`businessId`, never a whole object.

The engine's methods match the research part of `LocalLeadApi`
(`startResearch`, `getResearchJob`, `listResearchJobs`, `pause/resume/cancelResearch`),
so `src/lib/api/live.ts` can call it through an API route.

## Next

1. ~~OpenAI layer~~ built; switch on with a key (`--openai`) and tune prompts on real data.
2. Real tools: ~~website verification~~ and ~~audit~~ done. Next: Places
   discovery (needs a Google key), web search, socials. AI design review for Design & UX.
3. Supabase-backed memory and job rows, so jobs survive restarts.
4. OpenTelemetry spans per stage and tool call (`onCall` hook is ready).
5. BullMQ worker once jobs need to outlive a request.
