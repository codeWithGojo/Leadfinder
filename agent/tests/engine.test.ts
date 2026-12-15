/**
 * Engine tests, all on fake tools. Run with: npm run agent:test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAgentEngine, createFakeTools, createToolRunner, decideWebsite, ToolError, rulePlanner, type ToolImplementations } from "../src/index";
import { ResearchMemory } from "../src/engine/memory";
import type { ResearchSettings } from "../../src/types/index";

const settings = (over: Partial<ResearchSettings> = {}): ResearchSettings => ({
  objective: "",
  location: "Ibadan",
  category: "restaurants",
  targetCount: 50,
  depth: "standard",
  runAudits: true,
  ...over,
});
const quiet = (over = {}) => createFakeTools({ latencyMs: [0, 2], ...over });

test("never widens the location, and reports the shortfall", async () => {
  const engine = createAgentEngine({ tools: quiet(), backoffMs: 0 });
  const job = await engine.waitFor((await engine.startResearch(settings())).id);
  const results = await engine.getResults(job.id);

  assert.equal(job.status, "completed");
  assert.ok(results.length > 0 && results.length < 50);
  assert.ok(results.every((b) => b.city === "Ibadan"), "every result must be in Ibadan");
  assert.ok(job.events.some((e) => e.message.startsWith("Skipped results outside Ibadan")));
  assert.ok(job.events.some((e) => e.message.startsWith(`Only found ${results.length} of 50`)));
});

test("no_website always has at least 3 agreeing sources", async () => {
  const engine = createAgentEngine({ tools: quiet(), backoffMs: 0 });
  const job = await engine.waitFor((await engine.startResearch(settings({ depth: "deep" }))).id);
  const none = (await engine.getResults(job.id)).filter((b) => b.website.status === "no_website");
  assert.ok(none.length > 0);
  for (const b of none) {
    const agreeing = new Set(b.website.evidence.filter((e) => e.supports === "no_website").map((e) => e.source));
    assert.ok(agreeing.size >= 3, `${b.name} has only ${agreeing.size} agreeing sources`);
  }
});

test("an empty listing plus a failed search is NOT enough for no_website", () => {
  const memory = new ResearchMemory();
  memory.addCandidate({ placeId: "p1", name: "Test Spot", category: "restaurants", address: null, city: "Ibadan", country: "Nigeria", coordinates: null, phone: null, googleRating: null, reviewCount: null, listedWebsite: null });
  const { notes } = memory.get("p1");
  notes.search = undefined; // search tool failed
  notes.socials = { profiles: [], websiteLinks: [] };
  const d = decideWebsite(notes, [], new Date().toISOString());
  assert.equal(d.verdict, "inconclusive");
  assert.equal(d.website.status, "needs_verification");
});

test("a listed site that doesn't load is needs_verification, not no_website", () => {
  const memory = new ResearchMemory();
  memory.addCandidate({ placeId: "p2", name: "Dead Site", category: "restaurants", address: null, city: "Ibadan", country: "Nigeria", coordinates: null, phone: null, googleRating: null, reviewCount: null, listedWebsite: "https://deadsite.com.ng" });
  const { notes } = memory.get("p2");
  notes.search = { results: [], possibleOfficialDomains: [] };
  notes.socials = { profiles: [], websiteLinks: [] };
  const d = decideWebsite(
    notes,
    [{ origin: "listing", url: "https://deadsite.com.ng", result: { url: "https://deadsite.com.ng", reachable: false, httpStatus: 503, finalUrl: null, https: false, parked: false, belongsToBusiness: "unknown", thirdPartyPage: false } }],
    new Date().toISOString(),
  );
  assert.equal(d.website.status, "needs_verification");
  assert.deepEqual(d.website.alternativeDomains, ["deadsite.com.ng"]);
});

test("still completes when a third of tool calls fail", async () => {
  const engine = createAgentEngine({ tools: quiet({ failRate: 0.33, malformedRate: 0.05 }), backoffMs: 0 });
  const job = await engine.waitFor((await engine.startResearch(settings())).id);
  assert.equal(job.status, "completed");
  assert.equal(job.counts.verified, job.counts.discovered);
});

test("runner: retries transient errors, rejects bad input, never retries permanent errors", async () => {
  const tools = quiet({ failRate: 0 });
  let calls = 0;
  const flaky: ToolImplementations = {
    ...tools,
    async verify_website(i, c) {
      calls++;
      if (calls < 2) throw new ToolError("timeout", true);
      return tools.verify_website(i, c);
    },
    async search_business_online() {
      calls++;
      throw new ToolError("quota exceeded", false);
    },
  };
  const memory = new ResearchMemory();
  const ctx = { jobId: "j", memory, signal: new AbortController().signal };
  const runner = createToolRunner(flaky, { backoffMs: 0 });

  const page = await runner.runTool("discover_businesses", { location: "Ibadan", category: "restaurants", limit: 1 }, ctx);
  assert.ok(page.ok);
  const c = page.data.businesses[0];
  memory.addCandidate(c);

  calls = 0;
  const v = await runner.runTool("verify_website", { businessId: c.placeId, url: "https://example.com" }, ctx);
  assert.ok(v.ok);
  assert.equal(v.attempts, 2);

  calls = 0;
  const s = await runner.runTool("search_business_online", { businessId: c.placeId }, ctx);
  assert.ok(!s.ok);
  assert.equal(calls, 1, "permanent error must not be retried");

  const bad = await runner.runTool("verify_website", { businessId: c.placeId, url: "not a url" }, ctx);
  assert.ok(!bad.ok && bad.attempts === 0);
});

test("pause holds progress, resume continues, cancel keeps partial results", async () => {
  const engine = createAgentEngine({ tools: createFakeTools({ latencyMs: [5, 15], failRate: 0 }), backoffMs: 0 });
  const { id } = await engine.startResearch(settings());
  while ((await engine.getResearchJob(id))!.stage !== "verifying") await new Promise((r) => setTimeout(r, 5));

  const paused = await engine.pauseResearch(id);
  assert.equal(paused.status, "paused");
  await new Promise((r) => setTimeout(r, 100)); // let in-flight calls settle
  const a = (await engine.getResearchJob(id))!.counts.verified;
  await new Promise((r) => setTimeout(r, 200));
  assert.equal((await engine.getResearchJob(id))!.counts.verified, a, "no progress while paused");

  await engine.resumeResearch(id);
  await new Promise((r) => setTimeout(r, 60));
  const stopped = await engine.cancelResearch(id);
  assert.equal(stopped.status, "failed");
  assert.match(stopped.error ?? "", /stopped by user/i);
  assert.ok(stopped.resultBusinessIds.length > 0, "partial results kept");
});

test("stops gracefully when the tool budget runs out", async () => {
  const tight = { plan: async (s: ResearchSettings) => ({ ...(await rulePlanner.plan(s)), maxToolCalls: 15 }) };
  const engine = createAgentEngine({ tools: quiet({ failRate: 0 }), planner: tight, backoffMs: 0 });
  const job = await engine.waitFor((await engine.startResearch(settings())).id);
  assert.equal(job.status, "completed");
  assert.ok(job.events.some((e) => e.message.includes("Tool budget of 15")));
});

test("pitches are drafts built only on verified facts", async () => {
  const engine = createAgentEngine({ tools: quiet({ failRate: 0 }), backoffMs: 0 });
  const job = await engine.waitFor((await engine.startResearch(settings())).id);
  const b = (await engine.getResults(job.id))[0];
  const p = await engine.generatePitches(job.id, b.id, "new_website", "formal");
  assert.ok(p.basedOn.length > 0);
  assert.ok(p.whatsapp.includes(b.name));
});

test("rejects invalid settings before starting", async () => {
  const engine = createAgentEngine({ tools: quiet() });
  await assert.rejects(() => engine.startResearch(settings({ targetCount: 0 })));
  await assert.rejects(() => engine.startResearch(settings({ location: "" })));
});
