/**
 * Watch the engine run in the terminal, on fake tools.
 *
 *   npm run agent:demo
 *   npm run agent:demo -- --location "Ibadan" --category restaurants --count 50 --depth deep
 *   npm run agent:demo -- --fail 0.3          (make tools fail more, to watch retries)
 *   npm run agent:demo -- --pause             (pause for 2s mid-run, then resume)
 *   npm run agent:demo -- --cancel            (cancel mid-run, keep partial results)
 *   npm run agent:demo -- --ai                (add the AI layer, on the free fake model)
 *   npm run agent:demo -- --openai            (real OpenAI; needs OPENAI_API_KEY in .env.local)
 *   npm run agent:demo -- --ai --objective "restaurants with no website"
 *   npm run agent:demo -- --real              (real website checks + audits; businesses are still fake)
 */
import { createAgentEngine, createFakeTools, createToolSet, FakeModel, OpenAIModel, type ReasoningModel } from "./index";
import type { ResearchEvent, ResearchSettings } from "../../src/types/index";

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};
const flag = (name: string) => args.includes(`--${name}`);

const settings: ResearchSettings = {
  objective: arg("objective", "Find businesses that need a website or a better one"),
  location: arg("location", "Ibadan"),
  category: arg("category", "restaurants"),
  targetCount: Number(arg("count", "50")),
  depth: arg("depth", "standard") as ResearchSettings["depth"],
  runAudits: !flag("no-audits"),
};

const icon: Record<ResearchEvent["kind"], string> = { info: "·", found: "+", verified: "✓", audit: "▣", warning: "!", error: "✗" };

async function main() {
  let retries = 0;
  const fakeOpts = { failRate: Number(arg("fail", "0.08")), seed: Number(arg("seed", "42")) };
  const real = flag("real") || flag("real-verify");
  const tools = real ? createToolSet({ fake: fakeOpts }) : createFakeTools(fakeOpts);
  if (real) console.log("Website checks and audits: REAL internet (business names are fake, so most domains won't exist)");
  // Count retries by wrapping each tool once.
  const counted = Object.fromEntries(
    Object.entries(tools).map(([k, fn]) => [k, async (i: unknown, c: unknown) => {
      try {
        return await (fn as (i: unknown, c: unknown) => Promise<unknown>)(i, c);
      } catch (e) {
        retries++;
        throw e;
      }
    }]),
  ) as unknown as typeof tools;

  let model: ReasoningModel | undefined;
  if (flag("openai")) {
    try {
      process.loadEnvFile?.(".env.local");
    } catch {
      /* no .env.local */
    }
    model = new OpenAIModel();
  } else if (flag("ai")) model = new FakeModel();

  const engine = createAgentEngine({ tools: counted, backoffMs: 50, model });
  if (model) console.log(`AI layer on: ${model.name}`);
  console.log(`\nResearch: ${settings.targetCount} ${settings.category} in ${settings.location} (${settings.depth}${settings.runAudits ? ", with audits" : ""})\n`);

  const job = await engine.startResearch(settings);
  let printed = 0;
  let lastStage = "";
  let paused = false;
  let cancelled = false;

  while (true) {
    const j = (await engine.getResearchJob(job.id))!;
    for (const e of j.events.slice(printed)) {
      if (e.stage !== lastStage) {
        lastStage = e.stage;
        console.log(`\n── ${e.stage.toUpperCase()} ──`);
      }
      console.log(`  ${icon[e.kind]} ${e.businessName ? `[${e.businessName}] ` : ""}${e.message}`);
    }
    printed = j.events.length;

    if (flag("pause") && !paused && j.stage === "verifying") {
      paused = true;
      await engine.pauseResearch(job.id);
      const before = (await engine.getResearchJob(job.id))!.counts.verified;
      console.log(`\n  ⏸  Paused (verified so far: ${before}). Resuming in 2s...`);
      await new Promise((r) => setTimeout(r, 2000));
      const after = (await engine.getResearchJob(job.id))!.counts.verified;
      console.log(`  ▶  Resumed. Verified while paused: ${after - before} (only calls already in progress)\n`);
      await engine.resumeResearch(job.id);
    }
    if (flag("cancel") && !cancelled && j.stage === "verifying" && j.counts.verified >= 3) {
      cancelled = true;
      console.log("\n  ■ Cancelling...");
      await engine.cancelResearch(job.id);
    }
    if (j.status === "completed" || j.status === "failed") break;
    await new Promise((r) => setTimeout(r, 100));
  }

  const final = await engine.waitFor(job.id);
  const results = await engine.getResults(job.id);
  console.log(`\nStatus: ${final.status}${final.error ? ` (${final.error})` : ""}`);
  console.log(`Counts: ${JSON.stringify(final.counts)}   Failed tool attempts retried/handled: ${retries}\n`);

  console.table(
    results.slice(0, 12).map((b) => ({
      name: b.name,
      area: b.address?.split(",")[1]?.trim(),
      website: b.website.status,
      confidence: b.website.confidence,
      sources: b.website.sourcesInvestigated.length,
      opportunity: b.opportunityScore,
      presence: b.digitalPresenceScore,
      rating: b.googleRating,
    })),
  );

  const top = results.find((b) => b.website.status === "no_website") ?? results[0];
  if (top && final.status === "completed") {
    console.log(`\nEvidence for ${top.name}:`);
    for (const e of top.website.evidence) console.log(`  - ${e.source}: ${e.finding}  → ${e.supports}`);
    const pitch = await engine.generatePitches(job.id, top.id, top.website.status === "no_website" ? "new_website" : "redesign", "friendly");
    console.log(`\nSample WhatsApp pitch (draft only, never sent):\n\n${pitch.whatsapp}\n\nBased on: ${pitch.basedOn.join("; ")}\n`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
