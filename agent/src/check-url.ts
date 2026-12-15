/**
 * Try the real verify_website on any URL from your own machine.
 *
 *   npm run agent:check -- https://example.com "Business Name" "+234 803 123 4567"
 *
 * Name and phone are optional; they're used to decide whether the page
 * belongs to the business.
 */
import { createToolRunner, createToolSet } from "./index";
import { ResearchMemory } from "./engine/memory";

async function main() {
  const [url, name = "Unknown Business", phone = null] = process.argv.slice(2);
  if (!url) {
    console.log('Usage: npm run agent:check -- <url> ["Business Name"] ["phone"]');
    process.exit(1);
  }
  const memory = new ResearchMemory();
  memory.addCandidate({ placeId: "cli", name, category: "", address: null, city: "", country: "", coordinates: null, phone, googleRating: null, reviewCount: null, listedWebsite: null });
  const runner = createToolRunner(createToolSet(), {
    backoffMs: 500,
    onCall: (e) => !e.ok && console.log(`  attempt ${e.attempt} failed: ${e.error}`),
  });
  const started = Date.now();
  const r = await runner.runTool("verify_website", { businessId: "cli", url: url.startsWith("http") ? url : `https://${url}` }, { jobId: "cli", memory, signal: new AbortController().signal });
  console.log(`\n${url}  (${Date.now() - started} ms)\n`);
  if (!r.ok) {
    console.log(`  Tool failed after ${r.attempts} attempt(s): ${r.error}`);
    return;
  }
  const d = r.data;
  console.log(`  Loads:          ${d.reachable ? "yes" : "no"}${d.httpStatus ? ` (HTTP ${d.httpStatus})` : ""}`);
  console.log(`  Final URL:      ${d.finalUrl ?? "-"}`);
  console.log(`  HTTPS:          ${d.https ? "yes" : "no"}`);
  console.log(`  Parked/placeholder: ${d.parked ? "yes" : "no"}`);
  console.log(`  Listing on another site: ${d.thirdPartyPage ? "yes (directory/social/review page, not their own website)" : "no"}`);
  console.log(`  Their own site ("${name}"): ${d.belongsToBusiness}\n`);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
