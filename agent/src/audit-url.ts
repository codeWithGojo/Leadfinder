/**
 * Audit any real website from your own machine.
 *
 *   npm run agent:audit -- https://somesite.com.ng
 *   npm run agent:audit -- https://somesite.com.ng --pagespeed      (adds Google mobile speed, ~30s)
 *   npm run agent:audit -- https://somesite.com.ng --city "Port Harcourt" --json
 *
 * Optional: PAGESPEED_API_KEY in .env.local raises Google's rate limit.
 */
import { createToolRunner, createToolSet } from "./index";
import { ResearchMemory } from "./engine/memory";

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const arg = (n: string) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : undefined;
};

async function main() {
  const raw = args.find((a) => !a.startsWith("--") && !args[args.indexOf(a) - 1]?.startsWith("--"));
  if (!raw) {
    console.log("Usage: npm run agent:audit -- <url> [--pagespeed] [--city City] [--json]");
    process.exit(1);
  }
  try {
    process.loadEnvFile?.(".env.local");
  } catch {
    /* optional */
  }
  const url = raw.startsWith("http") ? raw : `https://${raw}`;
  const memory = new ResearchMemory();
  memory.addCandidate({ placeId: "cli", name: "", category: "", address: null, city: arg("city") ?? "", country: "", coordinates: null, phone: null, googleRating: null, reviewCount: null, listedWebsite: url });
  const tools = createToolSet({ audit: { pageSpeed: flag("pagespeed") ? { apiKey: process.env.PAGESPEED_API_KEY } : false } });
  const runner = createToolRunner(tools, { backoffMs: 1000, onCall: (e) => !e.ok && console.log(`  attempt ${e.attempt} failed: ${e.error}`) });
  const t0 = Date.now();
  if (flag("pagespeed")) console.log("Running Google PageSpeed too (can take 30s+)...");
  const r = await runner.runTool("audit_website", { businessId: "cli", url }, { jobId: "cli", memory, signal: new AbortController().signal });
  if (!r.ok) {
    console.log(`\nAudit failed: ${r.error}`);
    return;
  }
  const a = r.data;
  if (flag("json")) return console.log(JSON.stringify(a, null, 2));

  console.log(`\n${a.url}  (${Date.now() - t0} ms)\n`);
  console.log(`  Overall: ${a.overallScore ?? "-"}/100   Redesign opportunity: ${a.redesignOpportunity.level.toUpperCase()}`);
  console.log(`  ${a.redesignOpportunity.summary}\n`);
  for (const c of a.categories) console.log(`  ${c.label.padEnd(14)} ${c.score == null ? "not measured" + (c.origin === "ai" ? " (AI review, later)" : "") : `${c.score}/100`}`);
  console.log("\n  Metrics:");
  for (const m of a.metrics) console.log(`    ${m.ok ? "✓" : "✗"} ${m.label}: ${m.value} (target ${m.target})`);
  console.log("\n  Problems to fix:");
  const problems = a.categories.flatMap((c) => c.findings.filter((f) => f.severity !== "pass").map((f) => ({ ...f, cat: c.label })));
  if (!problems.length) console.log("    none");
  for (const f of problems) console.log(`    ${f.severity === "critical" ? "‼" : "!"} [${f.cat}] ${f.title}${f.detail ? `: ${f.detail}` : ""}${f.recommendation ? `\n        → ${f.recommendation}` : ""}`);
  console.log("");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
