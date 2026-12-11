/**
 * Real audit_website, tested offline on a fake internet.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createToolRunner, createToolSet, readPage, type WebDeps } from "../src/index";
import { ResearchMemory } from "../src/engine/memory";
import { scoreBreakdown } from "../../src/lib/scoring";
import type { WebsiteAudit } from "../../src/types/index";

type Route = { status?: number; html?: string; location?: string; headers?: Record<string, string>; json?: unknown; type?: string };

function internet(routes: Record<string, Route>, tls: Record<string, { valid: boolean; daysLeft: number; error?: string }> = {}) {
  const hits: string[] = [];
  const deps: WebDeps = {
    lookup: async () => ["102.89.1.10"],
    tls: async (host) => ({ valid: tls[host]?.valid ?? true, daysLeft: tls[host]?.daysLeft ?? 80, issuer: "Let's Encrypt", error: tls[host]?.error ?? null }),
    fetch: (async (input: string | URL | Request) => {
      const url = String(input);
      hits.push(url);
      const key = Object.keys(routes).find((k) => k === url || (k.endsWith("*") && url.startsWith(k.slice(0, -1))));
      const r = key ? routes[key] : { status: 404, html: "Not found" };
      const headers: Record<string, string> = { "content-type": r.json ? "application/json" : (r.type ?? "text/html; charset=utf-8"), ...(r.headers ?? {}) };
      if (r.location) headers.location = r.location;
      return new Response(r.json ? JSON.stringify(r.json) : (r.html ?? null), { status: r.status ?? 200, headers });
    }) as typeof fetch,
  };
  return { deps, hits };
}

async function audit(deps: WebDeps, url: string, opts: Parameters<typeof createToolSet>[0] = {}) {
  const memory = new ResearchMemory();
  memory.addCandidate({ placeId: "b1", name: "Grace Kitchen", category: "restaurants", address: null, city: "Port Harcourt", country: "Nigeria", coordinates: null, phone: null, googleRating: 4.5, reviewCount: 200, listedWebsite: url });
  const runner = createToolRunner(createToolSet({ deps, ...opts }), { backoffMs: 0 });
  const r = await runner.runTool("audit_website", { businessId: "b1", url }, { jobId: "j", memory, signal: new AbortController().signal });
  return { r, memory };
}

const cat = (a: WebsiteAudit, key: string) => a.categories.find((c) => c.key === key)!;
const metric = (a: WebsiteAudit, label: string) => a.metrics.find((m) => m.label === label);

const GOOD_HTML = `<!doctype html><html lang="en"><head>
<title>Grace Kitchen | Restaurant in Port Harcourt</title>
<meta name="description" content="Grace Kitchen serves jollof, pepper soup and grills in GRA, Port Harcourt. Order online or book a table.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="canonical" href="https://gracekitchen.ng/"><link rel="icon" href="/favicon.png">
<style>@media (max-width: 600px) { .menu { display: block } }</style>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Restaurant","name":"Grace Kitchen","address":{"@type":"PostalAddress","streetAddress":"12 Aba Road"}}</script>
</head><body><h1>Grace Kitchen</h1>
<img src="/a.webp" alt="Jollof rice" loading="lazy"><img src="/b.webp" alt="Grill"><img src="/c.webp" alt="Soup"><img src="/d.webp" alt="Dining room" loading="lazy">
<p>12 Aba Road, GRA, Port Harcourt. Open daily 10am - 10pm.</p>
<a href="tel:+2348035551234">Call us</a> <a href="https://wa.me/2348035551234">WhatsApp us</a>
<a href="/menu">Menu</a> <a href="/about">About</a> <form action="/contact"><input name="q"></form>
<a href="/order">Order now</a></body></html>`;

const POOR_HTML = `<html><head><title>Home</title></head><body>
<table width="980"><tr><td><img src="http://cdn.example.com/x.jpg"><img src="/y.jpg"><img src="/z.jpg"><img src="/w.jpg"></td></tr></table>
<p>Lorem ipsum dolor sit amet. Welcome to our restaurant.</p><a href="/broken-page">Gallery</a></body></html>`;

test("a well-built site scores high, with nothing critical", async () => {
  const { deps } = internet({
    "https://gracekitchen.ng/": { html: GOOD_HTML, headers: { "content-encoding": "br", "strict-transport-security": "max-age=31536000" } },
    "http://gracekitchen.ng/": { status: 301, location: "https://gracekitchen.ng/" },
    "https://gracekitchen.ng/robots.txt": { html: "User-agent: *\nSitemap: https://gracekitchen.ng/sitemap.xml", type: "text/plain" },
    "https://gracekitchen.ng/sitemap.xml": { html: "<urlset><url><loc>https://gracekitchen.ng/</loc></url></urlset>", type: "application/xml" },
    "https://gracekitchen.ng/menu": { html: "ok" },
    "https://gracekitchen.ng/about": { html: "ok" },
    "https://gracekitchen.ng/order": { html: "ok" },
  });
  const { r } = await audit(deps, "https://gracekitchen.ng/");
  assert.ok(r.ok, !r.ok ? r.error : "");
  const a = r.data as WebsiteAudit;
  assert.ok((a.overallScore ?? 0) >= 85, `overall ${a.overallScore}`);
  assert.equal(a.redesignOpportunity.level, "low");
  assert.equal(cat(a, "conversion").score, 100);
  assert.equal(cat(a, "security").score, 100);
  assert.equal(cat(a, "design_ux").score, null, "design is left for the AI, not guessed");
  assert.ok(a.categories.flatMap((c) => c.findings).every((f) => f.severity !== "critical"));
  assert.ok(a.categories.every((c) => c.findings.every((f) => f.origin === "measured")));
  assert.equal(metric(a, "HTTPS / valid TLS")?.ok, true);
});

test("a poor site scores low, explains why, and feeds the team's opportunity score", async () => {
  const { deps } = internet({ "http://oldkitchen.com.ng/": { html: POOR_HTML } });
  const { r, memory } = await audit(deps, "http://oldkitchen.com.ng/");
  assert.ok(r.ok, !r.ok ? r.error : "");
  const a = r.data as WebsiteAudit;
  assert.ok((a.overallScore ?? 100) < 50, `overall ${a.overallScore}`);
  assert.equal(a.redesignOpportunity.level, "high");
  const titles = a.categories.flatMap((c) => c.findings.filter((f) => f.severity !== "pass").map((f) => f.title));
  for (const t of ["No HTTPS", "Not set up for phones", "No click-to-call button", "No WhatsApp button", "Leftover template text", "Old fixed-width layout", "Broken links"]) assert.ok(titles.includes(t), `missing finding: ${t}`);
  assert.ok(a.categories.flatMap((c) => c.findings).filter((f) => f.severity !== "pass").every((f) => f.recommendation), "every problem has a recommendation");

  // The frontend's scoring reads these metrics.
  const { business } = memory.get("b1");
  const s = scoreBreakdown({ ...business, website: { ...business.website, status: "needs_improvement", url: a.url } }, a);
  assert.ok(s.factors.find((f) => f.key === "no_ssl")?.applies);
  assert.ok(s.factors.find((f) => f.key === "poor_mobile")?.applies);
});

test("an invalid certificate is a critical security finding", async () => {
  const { deps } = internet({ "https://expired.ng/": { html: GOOD_HTML } }, { "expired.ng": { valid: false, daysLeft: -3, error: "CERT_HAS_EXPIRED" } });
  const { r } = await audit(deps, "https://expired.ng/");
  assert.ok(r.ok);
  const a = r.data as WebsiteAudit;
  const f = cat(a, "security").findings.find((x) => x.id === "security_cert_valid");
  assert.equal(f?.severity, "critical");
  assert.equal(metric(a, "HTTPS / valid TLS")?.ok, false);
});

test("PageSpeed adds real mobile speed, and the slow-site factor uses it", async () => {
  const { deps } = internet({
    "https://slowsite.ng/": { html: GOOD_HTML },
    "https://www.googleapis.com/pagespeedonline/v5/runPagespeed*": {
      json: { lighthouseResult: { categories: { performance: { score: 0.31 } }, audits: { "largest-contentful-paint": { numericValue: 6200 }, "cumulative-layout-shift": { numericValue: 0.27 }, "total-byte-weight": { numericValue: 5_400_000 } } } },
    },
  });
  const { r, memory } = await audit(deps, "https://slowsite.ng/", { audit: { pageSpeed: {} } });
  assert.ok(r.ok);
  const a = r.data as WebsiteAudit;
  assert.equal(metric(a, "Largest Contentful Paint")?.value, "6.2s");
  assert.equal(metric(a, "Largest Contentful Paint")?.ok, false);
  assert.ok((cat(a, "performance").score ?? 100) < 60);
  const { business } = memory.get("b1");
  const s = scoreBreakdown({ ...business, website: { ...business.website, status: "needs_improvement", url: a.url } }, a);
  assert.ok(s.factors.find((f) => f.key === "slow_site")?.applies);
});

test("if PageSpeed fails, the audit still completes and says speed wasn't measured", async () => {
  const { deps } = internet({ "https://site.ng/": { html: GOOD_HTML }, "https://www.googleapis.com/pagespeedonline/v5/runPagespeed*": { status: 429, json: { error: "quota" } } });
  const { r } = await audit(deps, "https://site.ng/", { audit: { pageSpeed: {} } });
  assert.ok(r.ok);
  const a = r.data as WebsiteAudit;
  assert.ok(cat(a, "performance").findings.some((f) => f.title === "Mobile speed not measured"));
  assert.equal(metric(a, "Largest Contentful Paint"), undefined, "no made-up speed numbers");
});

test("sites that can't be loaded fail clearly", async () => {
  const { deps } = internet({ "https://gone.ng/": { status: 404, html: "Not found" }, "https://down.ng/": { status: 503, html: "down" } });
  const gone = await audit(deps, "https://gone.ng/");
  assert.ok(!gone.r.ok && !gone.r.retryable);
  const down = await audit(deps, "https://down.ng/");
  assert.ok(!down.r.ok && down.r.retryable);
});

test("extra requests stay within the budget", async () => {
  const many = GOOD_HTML.replace("</body>", `${Array.from({ length: 30 }, (_, i) => `<a href="/p${i}">p${i}</a>`).join("")}</body>`);
  const { deps, hits } = internet({ "https://big.ng/": { html: many } });
  const { r } = await audit(deps, "https://big.ng/", { audit: { maxExtraRequests: 3 } });
  assert.ok(r.ok);
  assert.ok(hits.length <= 1 + 3, `made ${hits.length} requests`);
});

test("page reading picks up WhatsApp, phone, hours, address and business schema", () => {
  const f = readPage(GOOD_HTML, "https://gracekitchen.ng/", "Port Harcourt");
  assert.deepEqual([f.whatsappLink, f.telLink, f.openingHours, f.addressOrMap, f.businessSchema, f.h1Count, f.responsiveHints], [true, true, true, true, true, 1, true]);
  const p = readPage(POOR_HTML, "https://oldkitchen.com.ng/");
  assert.deepEqual([p.whatsappLink, p.telLink, p.mixedContent, p.fixedWidthLayout, p.placeholderText], [false, false, true, true, true]);
});

const SPA_SHELL = `<!doctype html><html lang="en"><head><meta charset="UTF-8"><link rel="icon" href="/favicon.svg">
<meta name="viewport" content="width=device-width, initial-scale=1.0"><title>JBN Lounge | Snooker & Dining</title>
<script type="module" crossorigin src="/assets/index-abc.js"></script><link rel="stylesheet" href="/assets/index-abc.css"></head>
<body><div id="root"></div></body></html>`;

test("a JavaScript-built site (React/Vite) is not failed on content it can't see", async () => {
  const { deps } = internet({ "https://jbn-lounge.vercel.app/": { html: SPA_SHELL }, "http://jbn-lounge.vercel.app/": { status: 308, location: "https://jbn-lounge.vercel.app/" } });
  const { r } = await audit(deps, "https://jbn-lounge.vercel.app/");
  assert.ok(r.ok, !r.ok ? r.error : "");
  const a = r.data as WebsiteAudit;
  const problems = a.categories.flatMap((c) => c.findings.filter((f) => f.severity !== "pass").map((f) => f.title));
  for (const t of ["No WhatsApp button", "No click-to-call button", "No opening hours", "No main heading (H1)", "Compression off"]) assert.ok(!problems.includes(t), `must not claim: ${t}`);
  assert.ok(problems.includes("Content is built by JavaScript"));
  assert.equal(cat(a, "conversion").score, null, "conversion can't be judged from an empty shell");
  assert.match(a.redesignOpportunity.summary, /skipped, not failed/);
  // What IS readable is still checked.
  assert.equal(cat(a, "mobile").score, 100);
  assert.equal(cat(a, "security").score != null, true);
});
