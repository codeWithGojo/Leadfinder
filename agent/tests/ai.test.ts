/**
 * AI layer tests. No API key: FakeModel plus deliberately bad models that
 * lie, loop, or break, to prove our code stays in charge.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { createAgentEngine, createFakeTools, FakeModel, runModelLoop, findingIsGrounded, rulePlanner, type ReasoningModel, type ModelStep } from "../src/index";
import type { ResearchSettings } from "../../src/types/index";

const settings = (over: Partial<ResearchSettings> = {}): ResearchSettings => ({
  objective: "Find businesses that need a website",
  location: "Ibadan",
  category: "restaurants",
  targetCount: 50,
  depth: "standard",
  runAudits: true,
  ...over,
});
const tools = () => createFakeTools({ latencyMs: [0, 1], failRate: 0, malformedRate: 0 });

/** A model that answers every task with the same scripted reply. */
const scripted = (reply: (taskName: string) => ModelStep): ReasoningModel & { calls: number } => ({
  name: "scripted",
  calls: 0,
  async step(req) {
    this.calls++;
    return reply(req.task);
  },
});

test("AI planner reads the objective and only qualifies matching leads", async () => {
  const engine = createAgentEngine({ tools: tools(), model: new FakeModel(), backoffMs: 0 });
  const job = await engine.waitFor((await engine.startResearch(settings({ objective: "restaurants that don't have a website" }))).id);
  assert.match(job.events[0].message, /Focus: Businesses with no website/);
  assert.equal(job.status, "completed");
});

test("a broken planner falls back to the rule plan", async () => {
  const bad = scripted(() => ({ type: "final", text: "not json at all" }));
  const engine = createAgentEngine({ tools: tools(), model: bad, backoffMs: 0 });
  const job = await engine.waitFor((await engine.startResearch(settings())).id);
  assert.equal(job.status, "completed");
  assert.ok(job.events.some((e) => e.message.startsWith("AI planner unavailable")));
});

test("a model claiming an unchecked website is rejected", async () => {
  const liar = scripted((task) =>
    task === "investigate"
      ? { type: "final", text: JSON.stringify({ verdict: "has_website", url: "https://totally-made-up.com", reasoning: "I am sure." }) }
      : { type: "final", text: JSON.stringify({ emphasis: "any", qualifyThreshold: 50, interpretation: "Any lead." }) },
  );
  const engine = createAgentEngine({ tools: tools(), model: liar, backoffMs: 0 });
  const job = await engine.waitFor((await engine.startResearch(settings())).id);
  const results = await engine.getResults(job.id);
  assert.ok(results.every((b) => !b.website.url?.includes("totally-made-up")), "invented URL must never be stored");
  assert.ok(job.events.some((e) => e.message.includes("wasn't backed by the evidence")));
  const unclear = results.filter((b) => b.website.status === "needs_verification");
  assert.ok(unclear.length > 0);
  assert.ok(unclear.every((b) => b.website.evidence.some((e) => e.source === "AI review" && e.finding.includes("Rejected"))));
});

test("a model saying no_website cannot override the 3-source rule", async () => {
  const pushy = scripted((task) =>
    task === "investigate"
      ? { type: "final", text: JSON.stringify({ verdict: "no_website", url: null, reasoning: "Trust me." }) }
      : { type: "final", text: JSON.stringify({ emphasis: "any", qualifyThreshold: 50, interpretation: "Any lead." }) },
  );
  const engine = createAgentEngine({ tools: tools(), model: pushy, backoffMs: 0 });
  const job = await engine.waitFor((await engine.startResearch(settings())).id);
  const results = await engine.getResults(job.id);
  assert.ok(results.some((b) => b.website.status === "needs_verification"), "unclear cases stay unclear");
});

test("a model that keeps calling tools is stopped by the step limit", async () => {
  let n = 0;
  const looper = scripted((task) =>
    task === "investigate"
      ? { type: "tool_calls", calls: [{ id: `c${n++}`, name: "check_socials", arguments: "{}" }] }
      : { type: "final", text: JSON.stringify({ emphasis: "any", qualifyThreshold: 50, interpretation: "Any lead." }) },
  );
  const engine = createAgentEngine({ tools: tools(), model: looper, backoffMs: 0 });
  const job = await engine.waitFor((await engine.startResearch(settings())).id);
  assert.equal(job.status, "completed");
  // 1 plan call + at most 5 steps per unclear business
  const unclear = job.events.filter((e) => e.message.includes("AI review failed") || e.message.startsWith("Still unclear")).length;
  assert.ok(looper.calls <= 1 + unclear * 5);
});

test("the model budget caps AI spending and the job still completes", async () => {
  const model = new FakeModel();
  const tight = { plan: async (s: ResearchSettings) => ({ ...(await rulePlanner.plan(s)), maxModelCalls: 1 }) };
  const engine = createAgentEngine({ tools: tools(), model, planner: tight, backoffMs: 0 });
  const job = await engine.waitFor((await engine.startResearch(settings())).id);
  assert.equal(job.status, "completed");
  assert.ok(model.calls <= 1);
  assert.ok(job.events.some((e) => e.message.includes("Model budget of 1")));
});

test("AI pitch sentence is used only when grounded in cited facts", async () => {
  const good = createAgentEngine({ tools: tools(), model: new FakeModel(), backoffMs: 0 });
  const j1 = await good.waitFor((await good.startResearch(settings())).id);
  const top = (await good.getResults(j1.id)).find((b) => b.website.status === "no_website")!;
  const p1 = await good.generatePitches(j1.id, top.id, "new_website", "friendly");
  assert.match(p1.whatsapp, /I searched for/);
  assert.ok(p1.basedOn.some((f) => f.startsWith("No website was found")));

  // Invents "1,200 customers": not in any fact, so the template sentence is used.
  const inventor = scripted((task) =>
    task === "pitch_finding"
      ? { type: "final", text: JSON.stringify({ finding: "You lose about 1200 customers a month without a site.", factIds: [1] }) }
      : { type: "final", text: JSON.stringify({ emphasis: "any", qualifyThreshold: 50, interpretation: "Any lead.", verdict: "still_unclear", url: null, reasoning: "n/a" }) },
  );
  const bad = createAgentEngine({ tools: tools(), model: inventor, backoffMs: 0 });
  const j2 = await bad.waitFor((await bad.startResearch(settings())).id);
  const t2 = (await bad.getResults(j2.id)).find((b) => b.website.status === "no_website")!;
  const p2 = await bad.generatePitches(j2.id, t2.id, "new_website", "friendly");
  assert.ok(!p2.whatsapp.includes("1200"));
  assert.match(p2.whatsapp, /I couldn't find a website/);
});

test("grounding check catches invented numbers", () => {
  assert.ok(findingIsGrounded("Your site scored 42/100.", ["Website audit score 42/100"]));
  assert.ok(!findingIsGrounded("Your site scored 12/100.", ["Website audit score 42/100"]));
});

test("loop: bad tool arguments go back to the model, bad JSON gets one fix", async () => {
  let step = 0;
  const model = scripted(() => {
    step++;
    if (step === 1) return { type: "tool_calls", calls: [{ id: "a", name: "add", arguments: '{"x":"not a number"}' }] };
    if (step === 2) return { type: "final", text: "{oops" };
    return { type: "final", text: '{"answer": 3}' };
  });
  let ran = 0;
  const r = await runModelLoop(model, {
    task: "plan",
    instructions: "",
    input: "add",
    tools: [{ name: "add", description: "", parameters: z.object({ x: z.number() }), run: async () => (ran++, 3) }],
    output: { name: "answer", schema: z.object({ answer: z.number() }) },
  });
  assert.ok(r.ok);
  assert.equal(ran, 0, "tool must not run with invalid arguments");
  assert.equal(step, 3);
});
