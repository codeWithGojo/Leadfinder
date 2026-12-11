/**
 * Real verify_website, tested offline: fetch and DNS are replaced with a
 * small fake internet.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createToolRunner, createToolSet, isPrivateAddress, matchBusiness, type ToolImplementations } from "../src/index";
import { ResearchMemory } from "../src/engine/memory";
import type { VerifyDeps } from "../src/tools/real/index";

type Route = { status?: number; html?: string; location?: string; type?: string; error?: string; hang?: boolean };

/** A fake internet: DNS table + one response per URL. */
function internet(dns: Record<string, string[]>, routes: Record<string, Route>) {
  const hits: string[] = [];
  const deps: VerifyDeps = {
    lookup: async (host) => {
      if (!dns[host]) throw Object.assign(new Error("not found"), { code: "ENOTFOUND" });
      return dns[host];
    },
    fetch: (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      hits.push(url);
      const r = routes[url];
      if (!r) throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED" } });
      if (r.hang) {
        return new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" }))));
      }
      if (r.error) throw Object.assign(new TypeError("fetch failed"), { cause: { code: r.error } });
      const headers: Record<string, string> = { "content-type": r.type ?? "text/html; charset=utf-8" };
      if (r.location) headers.location = r.location;
      return new Response(r.html ?? null, { status: r.status ?? 200, headers });
    }) as typeof fetch,
  };
  return { deps, hits };
}

const PUBLIC = ["102.89.1.10"];
const business: { name: string; phone: string | null } = { name: "Grace Kitchen", phone: "+234 803 555 1234" };

async function verify(deps: VerifyDeps, url: string, b = business, timeoutMs = 2000) {
  const tools: ToolImplementations = createToolSet({ verify: { deps, options: { timeoutMs } } });
  const memory = new ResearchMemory();
  memory.addCandidate({ placeId: "b1", name: b.name, category: "restaurants", address: null, city: "Ibadan", country: "Nigeria", coordinates: null, phone: b.phone, googleRating: null, reviewCount: null, listedWebsite: null });
  const runner = createToolRunner(tools, { backoffMs: 0 });
  return runner.runTool("verify_website", { businessId: "b1", url }, { jobId: "j", memory, signal: new AbortController().signal });
}

const page = (body: string, title = "Home") => `<html><head><title>${title}</title></head><body>${body}</body></html>`;
const filler = "Fresh meals daily. Open Monday to Saturday. Delivery available across the city. ".repeat(5);

test("the business's own site: phone on the page means yes", async () => {
  const { deps } = internet({ "gracekitchen.com.ng": PUBLIC }, { "https://gracekitchen.com.ng": { html: page(`${filler} Call us: 0803 555 1234`) } });
  const r = await verify(deps, "https://gracekitchen.com.ng");
  assert.ok(r.ok);
  assert.deepEqual([r.data.reachable, r.data.https, r.data.parked, r.data.belongsToBusiness], [true, true, false, "yes"]);
});

test("follows redirects and reports the final URL", async () => {
  const { deps } = internet(
    { "gracekitchen.com.ng": PUBLIC, "www.gracekitchen.com.ng": PUBLIC },
    {
      "http://gracekitchen.com.ng": { status: 301, location: "https://www.gracekitchen.com.ng/" },
      "https://www.gracekitchen.com.ng/": { html: page(filler, "Grace Kitchen | Ibadan") },
    },
  );
  const r = await verify(deps, "http://gracekitchen.com.ng");
  assert.ok(r.ok);
  assert.equal(r.data.finalUrl, "https://www.gracekitchen.com.ng/");
  assert.equal(r.data.https, true);
  assert.equal(r.data.belongsToBusiness, "yes");
});

test("detects parked pages by text and by redirect to a domain marketplace", async () => {
  const { deps } = internet(
    { "a.com": PUBLIC, "b.com": PUBLIC, "sedo.com": PUBLIC },
    {
      "https://a.com": { html: page("This domain is for sale! Buy this domain today.") },
      "https://b.com": { status: 302, location: "https://sedo.com/search/details/?domain=b.com" },
      "https://sedo.com/search/details/?domain=b.com": { html: page(filler) },
    },
  );
  const a = await verify(deps, "https://a.com");
  const b = await verify(deps, "https://b.com");
  assert.ok(a.ok && a.data.parked);
  assert.ok(b.ok && b.data.parked);
});

test("someone else's site is 'no'; partial name is 'unknown'", async () => {
  const { deps } = internet(
    { "gracekitchen.com": PUBLIC, "grace.com": PUBLIC },
    {
      "https://gracekitchen.com": { html: page(`${filler} Kitchen cabinets and countertops in Texas.`, "Kitchens by Design") },
      "https://grace.com": { html: page(`${filler} Grace Church welcomes you.`) },
    },
  );
  const other = await verify(deps, "https://gracekitchen.com");
  assert.ok(other.ok);
  assert.equal(other.data.belongsToBusiness, "unknown", "'kitchen' alone is a partial match");
  const church = await verify(deps, "https://grace.com", { name: "Royal Spot Lounge", phone: null });
  assert.ok(church.ok);
  assert.equal(church.data.belongsToBusiness, "no");
});

test("a domain that doesn't exist is a clear 'doesn't load', not an error", async () => {
  const { deps } = internet({}, {});
  const r = await verify(deps, "https://nothing-here.ng");
  assert.ok(r.ok);
  assert.equal(r.data.reachable, false);
  assert.equal(r.attempts, 1, "no retry for a definite answer");
});

test("refuses private and internal addresses, including via redirect", async () => {
  const { deps, hits } = internet(
    { "evil.com": PUBLIC, "internal.evil.com": ["10.0.0.5"] },
    { "https://evil.com": { status: 302, location: "http://169.254.169.254/latest/meta-data" } },
  );
  const viaRedirect = await verify(deps, "https://evil.com");
  assert.ok(!viaRedirect.ok && !viaRedirect.retryable);
  assert.ok(!hits.includes("http://169.254.169.254/latest/meta-data"), "must not fetch the internal address");
  const viaDns = await verify(deps, "https://internal.evil.com");
  assert.ok(!viaDns.ok);
  const local = await verify(deps, "http://localhost:3000");
  assert.ok(!local.ok);
  assert.ok(isPrivateAddress("192.168.1.1") && isPrivateAddress("::1") && isPrivateAddress("::ffff:127.0.0.1"));
  assert.ok(!isPrivateAddress("102.89.1.10"));
});

test("falls back to http when https fails, and reports no SSL", async () => {
  const { deps } = internet({ "oldsite.com.ng": PUBLIC }, { "https://oldsite.com.ng": { error: "ECONNREFUSED" }, "http://oldsite.com.ng": { html: page(`${filler} Grace Kitchen`) } });
  const r = await verify(deps, "https://oldsite.com.ng");
  assert.ok(r.ok);
  assert.equal(r.data.reachable, true);
  assert.equal(r.data.https, false);
});

test("timeouts are retried, then reported as a failure", async () => {
  const { deps, hits } = internet({ "slow.com": PUBLIC }, { "https://slow.com": { hang: true } });
  const r = await verify(deps, "https://slow.com", business, 50);
  assert.ok(!r.ok && r.retryable);
  assert.equal(hits.filter((h) => h === "https://slow.com").length, 2, "runner retried once");
});

test("server errors count as not loading; bot protection counts as a site", async () => {
  const { deps } = internet({ "down.com": PUBLIC, "cf.com": PUBLIC }, { "https://down.com": { status: 503, html: "Service Unavailable" }, "https://cf.com": { status: 403, html: "Just a moment..." } });
  const down = await verify(deps, "https://down.com");
  assert.ok(down.ok && !down.data.reachable && down.data.httpStatus === 503);
  const cf = await verify(deps, "https://cf.com");
  assert.ok(cf.ok && cf.data.reachable && cf.data.belongsToBusiness === "unknown");
});

test("reads only the first part of a huge page", async () => {
  const huge = page(`${"x ".repeat(400_000)} 0803 555 1234`);
  const { deps } = internet({ "big.com": PUBLIC }, { "https://big.com": { html: huge } });
  const r = await verify(deps, "https://big.com");
  assert.ok(r.ok);
  assert.notEqual(r.data.belongsToBusiness, "yes", "phone past the size limit is never read");
});

test("name matching handles phone formats and joined-up names", () => {
  assert.equal(matchBusiness(`${filler} WhatsApp 2348035551234`, business), "yes");
  assert.equal(matchBusiness(`${filler} Welcome to GraceKitchen`, business), "yes");
  assert.equal(matchBusiness("tiny", business), "unknown");
});

test("a listing page on a directory is NOT the business's own website", async () => {
  const waterside = { name: "The Waterside Restaurant", phone: "+234 902 230 2886" };
  const { deps } = internet(
    { "escapeng.com": PUBLIC, "unknowndirectory.ng": PUBLIC, "www.facebook.com": PUBLIC, "thewaterside.ng": PUBLIC },
    {
      // The real case: escapeng.com shows the name and phone, but it's a directory.
      "https://escapeng.com/the-waterside-restaurant": { html: page(`${filler} The Waterside Restaurant. Call 0902 230 2886.`) },
      // A directory we don't know, caught by the pattern: name in the path, not the domain.
      "https://unknowndirectory.ng/listing/waterside-restaurant-ph": { html: page(`${filler} The Waterside Restaurant`) },
      "https://www.facebook.com/thewatersideph": { html: page(`${filler} The Waterside Restaurant`) },
      // Their own site: name in the domain.
      "https://thewaterside.ng/menu": { html: page(`${filler} The Waterside Restaurant menu. 0902 230 2886`) },
    },
  );
  for (const url of ["https://escapeng.com/the-waterside-restaurant", "https://unknowndirectory.ng/listing/waterside-restaurant-ph", "https://www.facebook.com/thewatersideph"]) {
    const r = await verify(deps, url, waterside);
    assert.ok(r.ok, url);
    assert.equal(r.data.thirdPartyPage, true, url);
    assert.equal(r.data.belongsToBusiness, "no", url);
  }
  const own = await verify(deps, "https://thewaterside.ng/menu", waterside);
  assert.ok(own.ok);
  assert.equal(own.data.thirdPartyPage, false);
  assert.equal(own.data.belongsToBusiness, "yes");
});

test("own site with an unrelated domain name still counts, by its content", async () => {
  const { deps } = internet({ "eatwell.ng": PUBLIC }, { "https://eatwell.ng": { html: page(`${filler} Grace Kitchen, call 0803 555 1234`) } });
  const r = await verify(deps, "https://eatwell.ng");
  assert.ok(r.ok);
  assert.equal(r.data.thirdPartyPage, false);
  assert.equal(r.data.belongsToBusiness, "yes");
});
