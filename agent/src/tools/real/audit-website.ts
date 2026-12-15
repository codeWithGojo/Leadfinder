/**
 * Real audit_website: measures a business's site and explains what to fix.
 *
 * Level 1 (always): one page load + a few small requests (robots.txt,
 * sitemap.xml, http→https, TLS certificate, a sample of internal links).
 * Level 2 (optional): Google PageSpeed Insights for real mobile speed
 * (Largest Contentful Paint etc.). Free, slower, rate-limited without a key.
 *
 * Every score here is measured (origin "measured"). Design & UX needs the AI,
 * so it is left unscored (null) instead of guessed.
 */
import type { AuditCategory, AuditCategoryKey, AuditFinding, AuditMetric, WebsiteAudit } from "../../../../src/types/index";
import { ToolError, type ToolContext } from "../registry";
import { Blocked, NotFound, defaultWebDeps, isTimeout, safeFetch, type Fetched, type TlsInfo, type WebDeps } from "./http";

export interface AuditOptions {
  timeoutMs?: number;
  /** Max extra requests besides the page itself. Default 10. */
  maxExtraRequests?: number;
  /** Turn on Google PageSpeed Insights. Optional API key raises the rate limit. */
  pageSpeed?: false | { apiKey?: string; timeoutMs?: number };
}

/* ---------------- what the page says ---------------- */

export interface PageFacts {
  title: string;
  metaDescription: string | null;
  h1Count: number;
  images: number;
  imagesWithAlt: number;
  lazyImages: number;
  viewport: string | null;
  lang: string | null;
  canonical: boolean;
  businessSchema: boolean;
  scripts: number;
  responsiveHints: boolean;
  fixedWidthLayout: boolean;
  mixedContent: boolean;
  telLink: boolean;
  whatsappLink: boolean;
  formOrEmail: boolean;
  addressOrMap: boolean;
  openingHours: boolean;
  callToAction: boolean;
  favicon: boolean;
  placeholderText: boolean;
  internalLinks: string[];
  /** Readable text characters in the HTML as served. */
  visibleTextLength: number;
  /** An empty app shell whose content is built by JavaScript (React, Vue, Vite...). */
  clientRendered: boolean;
}

const SKIP_SCHEMA = new Set(["WebSite", "WebPage", "BreadcrumbList", "ImageObject", "SiteNavigationElement", "ListItem", "SearchAction", "EntryPoint", "ReadAction"]);

function schemaTypes(html: string): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (v && typeof v === "object") {
      const t = (v as Record<string, unknown>)["@type"];
      if (typeof t === "string") out.push(t);
      if (Array.isArray(t)) out.push(...t.filter((x): x is string => typeof x === "string"));
      Object.values(v).forEach(walk);
    }
  };
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      walk(JSON.parse(m[1]));
    } catch {
      /* invalid JSON-LD is simply ignored */
    }
  }
  return out;
}

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i"))?.[1] ?? null;

export function readPage(html: string, finalUrl: string, city = ""): PageFacts {
  const base = new URL(finalUrl);
  const tags = (name: string) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((m) => m[0]);
  const metas = tags("meta");
  const metaNamed = (n: string) => {
    const tag = metas.find((t) => (attr(t, "name") ?? attr(t, "property") ?? "").toLowerCase() === n);
    return tag ? attr(tag, "content") : null;
  };
  const imgs = tags("img");
  const links = tags("link");
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const hrefs = [...html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1].trim());

  const internal = new Set<string>();
  for (const h of hrefs) {
    try {
      const u = new URL(h, base);
      if ((u.protocol === "http:" || u.protocol === "https:") && u.hostname === base.hostname) {
        u.hash = "";
        if (u.toString() !== base.toString()) internal.add(u.toString());
      }
    } catch {
      /* not a URL */
    }
  }

  const types = schemaTypes(html);
  const cityRe = city ? new RegExp(`\\b${city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i") : null;

  return {
    title: (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim(),
    metaDescription: metaNamed("description"),
    h1Count: (html.match(/<h1\b/gi) ?? []).length,
    images: imgs.length,
    imagesWithAlt: imgs.filter((t) => (attr(t, "alt") ?? "").trim().length > 0).length,
    lazyImages: imgs.filter((t) => /loading\s*=\s*["']?lazy/i.test(t)).length,
    viewport: metaNamed("viewport"),
    lang: attr(html.match(/<html\b[^>]*>/i)?.[0] ?? "", "lang"),
    canonical: links.some((t) => (attr(t, "rel") ?? "").toLowerCase() === "canonical"),
    businessSchema: types.some((t) => !SKIP_SCHEMA.has(t)),
    scripts: tags("script").filter((t) => /\bsrc\s*=/.test(t)).length,
    responsiveHints: /@media[^{]*\((?:max|min)-width/i.test(html) || links.some((t) => /\bmedia\s*=/.test(t)) || /\b(?:col-(?:xs|sm|md|lg|xl)-\d|(?:sm|md|lg|xl):[a-z])/.test(html),
    fixedWidthLayout: /<(?:table|body|div)\b[^>]*\bwidth\s*=\s*["']?(?:[6-9]\d\d|\d{4,})/i.test(html),
    mixedContent: base.protocol === "https:" && /<(?:script|img|link|iframe|source|video|audio)\b[^>]*\b(?:src|href)\s*=\s*["']http:\/\//i.test(html),
    telLink: hrefs.some((h) => /^tel:/i.test(h)),
    whatsappLink: hrefs.some((h) => /(?:wa\.me\/|api\.whatsapp\.com|whatsapp:\/\/|chat\.whatsapp\.com)/i.test(h)),
    formOrEmail: /<form\b/i.test(html) || hrefs.some((h) => /^mailto:/i.test(h)),
    addressOrMap: /google\.[a-z.]+\/maps|maps\.google|maps\.app\.goo\.gl|goo\.gl\/maps/i.test(html) || /\b(?:plot\s*\d+|no\.?\s*\d+[, ]|\d+[a-z]?\s*,?\s*[a-z]+\s+(?:street|st\.|road|rd\.|avenue|ave\.|close|crescent|way|drive|lane))/i.test(text) || types.includes("PostalAddress") || Boolean(cityRe?.test(text)),
    openingHours: /\b(?:opening hours|opening times|business hours|we(?:'| a)re open|open daily|open (?:mon|tue|wed|thu|fri|sat|sun))/i.test(text) || /\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\s*(?:-|–|to)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)/i.test(text) || types.includes("OpeningHoursSpecification"),
    callToAction: /\b(?:order now|order online|book now|book a table|reserve|reservation|call now|call us|get a quote|contact us|whatsapp us|chat with us|shop now|buy now|get started)\b/i.test(text),
    favicon: links.some((t) => /\bicon\b/i.test(attr(t, "rel") ?? "")),
    placeholderText: /lorem ipsum|sample page|just another wordpress site|hello world!/i.test(text),
    internalLinks: [...internal].slice(0, 6),
    visibleTextLength: text.trim().length,
    clientRendered:
      text.trim().length < 200 &&
      (/<div[^>]+id\s*=\s*["'](?:root|app|__next|__nuxt|svelte|main|q-app)["']/i.test(html) || /<script[^>]+type\s*=\s*["']module["']/i.test(html) || /<noscript>[^<]*enable javascript/i.test(html)),
  };
}

/* ---------------- extra measurements ---------------- */

export interface PageSpeedResult {
  performance: number; // 0-100
  lcpMs: number | null;
  cls: number | null;
  tbtMs: number | null;
  totalBytes: number | null;
}

export async function runPageSpeed(url: string, deps: WebDeps, o: { apiKey?: string; timeoutMs?: number }, signal: AbortSignal): Promise<PageSpeedResult> {
  const q = new URLSearchParams({ url, strategy: "mobile", category: "performance" });
  if (o.apiKey) q.set("key", o.apiKey);
  const res = await deps.fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${q}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(o.timeoutMs ?? 45_000)]) });
  if (!res.ok) throw new Error(`PageSpeed returned HTTP ${res.status}`);
  const json = (await res.json()) as { lighthouseResult?: { categories?: { performance?: { score?: number } }; audits?: Record<string, { numericValue?: number }> } };
  const lh = json.lighthouseResult;
  const score = lh?.categories?.performance?.score;
  if (typeof score !== "number") throw new Error("PageSpeed gave no performance score");
  const num = (k: string) => (typeof lh?.audits?.[k]?.numericValue === "number" ? lh.audits[k].numericValue! : null);
  return { performance: Math.round(score * 100), lcpMs: num("largest-contentful-paint"), cls: num("cumulative-layout-shift"), tbtMs: num("total-blocking-time"), totalBytes: num("total-byte-weight") };
}

/* ---------------- scoring ---------------- */

interface Check {
  category: AuditCategoryKey;
  id: string;
  weight: number;
  /** null = couldn't be measured; left out of the score */
  pass: boolean | null;
  passTitle: string;
  failTitle: string;
  detail: string;
  recommendation: string;
  critical?: boolean;
}

const LABELS: Record<AuditCategoryKey, string> = {
  design_ux: "Design & UX",
  mobile: "Mobile",
  performance: "Performance",
  seo: "SEO",
  security: "Security",
  conversion: "Conversion",
  functionality: "Functionality",
};
/** How much each category counts toward the overall score. */
const CATEGORY_WEIGHT: Record<AuditCategoryKey, number> = { design_ux: 1, mobile: 1.5, performance: 1, seo: 1, security: 1, conversion: 1.5, functionality: 0.5 };

export interface AuditInputs {
  url: string;
  page: Fetched;
  facts: PageFacts;
  tls: TlsInfo | null;
  httpRedirectsToHttps: boolean | null;
  robotsTxt: boolean | null;
  sitemap: boolean | null;
  brokenLinks: { checked: number; broken: number } | null;
  faviconFile: boolean | null;
  pageSpeed: PageSpeedResult | null;
  pageSpeedError: string | null;
}

export function buildChecks(i: AuditInputs): Check[] {
  const f = i.facts;
  const https = i.page.finalUrl.startsWith("https://");
  const kb = Math.round(i.page.bytes / 1024);
  const altPct = f.images ? Math.round((f.imagesWithAlt / f.images) * 100) : null;
  const titleLen = f.title.length;
  /** Content checks can't be judged from an empty JavaScript shell: skip instead of failing. */
  const body = <T,>(v: T): T | null => (f.clientRendered ? null : v);
  const descLen = f.metaDescription?.trim().length ?? 0;
  const c = (x: Check) => x;

  return [
    /* security */
    c({ category: "security", id: "https", weight: 40, pass: https, critical: true, passTitle: "Served over HTTPS", failTitle: "No HTTPS", detail: https ? "The site loads securely." : "The site loads over plain http. Browsers mark it 'Not secure'.", recommendation: "Install a free SSL certificate (Let's Encrypt) and redirect http to https." }),
    c({ category: "security", id: "cert_valid", weight: 20, pass: https && i.tls ? i.tls.valid : null, critical: true, passTitle: "Valid SSL certificate", failTitle: "SSL certificate problem", detail: i.tls?.valid ? `Issued by ${i.tls.issuer ?? "a trusted authority"}.` : `Certificate error: ${i.tls?.error ?? "unknown"}. Visitors see a security warning.`, recommendation: "Renew or reinstall the SSL certificate." }),
    c({ category: "security", id: "cert_expiry", weight: 5, pass: https && i.tls?.valid && i.tls.daysLeft != null ? i.tls.daysLeft > 14 : null, passTitle: "Certificate not expiring soon", failTitle: "SSL certificate expires soon", detail: `Expires in ${i.tls?.daysLeft ?? "?"} days.`, recommendation: "Turn on automatic certificate renewal." }),
    c({ category: "security", id: "http_redirect", weight: 15, pass: https ? i.httpRedirectsToHttps : null, passTitle: "http redirects to https", failTitle: "http version doesn't redirect to https", detail: i.httpRedirectsToHttps ? "Typing the address without https still lands on the secure site." : "Visitors who type the plain address stay on the insecure version.", recommendation: "Add a permanent (301) redirect from http to https." }),
    c({ category: "security", id: "hsts", weight: 10, pass: https ? i.page.headers.has("strict-transport-security") : null, passTitle: "HSTS enabled", failTitle: "No HSTS header", detail: "HSTS tells browsers to always use https for this site.", recommendation: "Add a Strict-Transport-Security header." }),
    c({ category: "security", id: "mixed_content", weight: 10, pass: https ? body(!f.mixedContent) : null, passTitle: "No insecure files on the secure page", failTitle: "Insecure files loaded on a secure page", detail: "Some images or scripts load over plain http, which browsers may block.", recommendation: "Change http:// links for images and scripts to https://." }),

    /* seo */
    c({ category: "seo", id: "title", weight: 20, pass: titleLen > 0, critical: true, passTitle: "Page has a title", failTitle: "Missing page title", detail: titleLen ? `"${f.title.slice(0, 70)}"` : "Google shows the address instead of a name.", recommendation: "Add a title like 'Business Name | What you do in City'." }),
    c({ category: "seo", id: "title_length", weight: 10, pass: titleLen ? titleLen >= 10 && titleLen <= 65 : null, passTitle: "Title length is good", failTitle: titleLen < 10 ? "Title too short" : "Title too long", detail: `${titleLen} characters (aim for 10-65).`, recommendation: "Name the business, the service and the city in the title." }),
    c({ category: "seo", id: "description", weight: 15, pass: descLen > 0, passTitle: "Has a meta description", failTitle: "No meta description", detail: descLen ? `${descLen} characters.` : "Google makes up its own snippet from random page text.", recommendation: "Write a 1-2 sentence description of what you offer and where." }),
    c({ category: "seo", id: "description_length", weight: 5, pass: descLen ? descLen >= 50 && descLen <= 170 : null, passTitle: "Description length is good", failTitle: "Description length off", detail: `${descLen} characters (aim for 50-170).`, recommendation: "Keep it between 50 and 170 characters." }),
    c({ category: "seo", id: "h1", weight: 15, pass: body(f.h1Count === 1), passTitle: "One main heading", failTitle: f.h1Count === 0 ? "No main heading (H1)" : `${f.h1Count} main headings (H1)`, detail: "Search engines use the main heading to understand the page.", recommendation: "Use exactly one H1 that says what the business does." }),
    c({ category: "seo", id: "alt", weight: 10, pass: altPct == null ? null : body(altPct >= 80), passTitle: "Images have descriptions", failTitle: "Images missing descriptions (alt text)", detail: altPct == null ? "" : `${altPct}% of ${f.images} images have alt text.`, recommendation: "Describe each image, e.g. 'Jollof rice with chicken'." }),
    c({ category: "seo", id: "schema", weight: 10, pass: f.businessSchema ? true : body(false), passTitle: "Business details marked up for Google", failTitle: "No structured business data", detail: "Structured data helps Google show hours, address and ratings.", recommendation: "Add LocalBusiness structured data (name, address, phone, hours)." }),
    c({ category: "seo", id: "js_content", weight: 10, pass: !f.clientRendered, passTitle: "Content readable without JavaScript", failTitle: "Content is built by JavaScript", detail: "The page arrives almost empty and the browser builds the content afterwards. Google can usually read it, but more slowly, and WhatsApp/Facebook link previews and some search engines see an empty page.", recommendation: "Pre-render or server-render the pages (for example Next.js, or a pre-render plugin for Vite/React)." }),
    c({ category: "seo", id: "canonical", weight: 5, pass: f.canonical, passTitle: "Canonical URL set", failTitle: "No canonical URL", detail: "", recommendation: "Add a canonical link tag." }),
    c({ category: "seo", id: "lang", weight: 5, pass: Boolean(f.lang), passTitle: "Page language set", failTitle: "Page language not set", detail: "", recommendation: 'Add lang="en" to the html tag.' }),
    c({ category: "seo", id: "robots", weight: 5, pass: i.robotsTxt, passTitle: "robots.txt present", failTitle: "No robots.txt", detail: "", recommendation: "Add a robots.txt that points to the sitemap." }),
    c({ category: "seo", id: "sitemap", weight: 5, pass: i.sitemap, passTitle: "Sitemap present", failTitle: "No sitemap.xml", detail: "", recommendation: "Add a sitemap.xml and submit it in Google Search Console." }),

    /* mobile */
    c({ category: "mobile", id: "viewport", weight: 60, pass: /width\s*=\s*device-width/i.test(f.viewport ?? ""), critical: true, passTitle: "Mobile viewport set", failTitle: "Not set up for phones", detail: f.viewport ? `Viewport: ${f.viewport}` : "No viewport tag: phones show a shrunken desktop page.", recommendation: "Add <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"> and a responsive layout." }),
    c({ category: "mobile", id: "responsive", weight: 20, pass: f.responsiveHints ? true : null, passTitle: "Responsive layout detected", failTitle: "No responsive layout detected", detail: "Layout adapts to screen size.", recommendation: "Use a responsive layout." }),
    c({ category: "mobile", id: "fixed_width", weight: 20, pass: body(!f.fixedWidthLayout), passTitle: "No fixed-width layout", failTitle: "Old fixed-width layout", detail: "Wide fixed-width tables or blocks force sideways scrolling on phones.", recommendation: "Replace fixed widths with flexible ones." }),

    /* performance */
    ...(i.pageSpeed
      ? [
          c({ category: "performance", id: "lcp", weight: 50, pass: i.pageSpeed.lcpMs == null ? null : i.pageSpeed.lcpMs <= 2500, critical: (i.pageSpeed.lcpMs ?? 0) > 4000, passTitle: "Main content loads fast on mobile", failTitle: "Slow to load on mobile", detail: `Largest Contentful Paint ${((i.pageSpeed.lcpMs ?? 0) / 1000).toFixed(1)}s on a mobile connection (Google PageSpeed).`, recommendation: "Compress images, use WebP, and remove unused scripts." }),
          c({ category: "performance", id: "cls", weight: 20, pass: i.pageSpeed.cls == null ? null : i.pageSpeed.cls <= 0.1, passTitle: "Layout is stable while loading", failTitle: "Page jumps around while loading", detail: `Cumulative Layout Shift ${i.pageSpeed.cls?.toFixed(2)}.`, recommendation: "Set image sizes so content doesn't shift." }),
          c({ category: "performance", id: "weight", weight: 30, pass: i.pageSpeed.totalBytes == null ? null : i.pageSpeed.totalBytes <= 2_000_000, passTitle: "Page weight is reasonable", failTitle: "Page is heavy for mobile data", detail: `${((i.pageSpeed.totalBytes ?? 0) / 1_000_000).toFixed(1)} MB in total. Costly on mobile data.`, recommendation: "Resize and compress images; drop unused libraries." }),
        ]
      : []),
    c({ category: "performance", id: "ttfb", weight: 30, pass: i.page.ttfbMs <= 800, passTitle: "Server responds quickly", failTitle: "Slow server response", detail: `First response in ${i.page.ttfbMs} ms (aim for under 800 ms).`, recommendation: "Use caching or better hosting; consider a CDN." }),
    c({ category: "performance", id: "html_size", weight: 20, pass: !i.page.truncated && kb <= 200, passTitle: "Page code is lean", failTitle: "Page code is very large", detail: `${i.page.truncated ? "Over " : ""}${kb} KB of HTML.`, recommendation: "Remove inline data and unused code." }),
    c({ category: "performance", id: "compression", weight: 15, pass: i.page.bytes < 1500 ? null : /gzip|br|deflate|zstd/i.test(i.page.headers.get("content-encoding") ?? ""), passTitle: "Compression on", failTitle: "Compression off", detail: "Compressed pages download several times faster.", recommendation: "Turn on gzip or Brotli on the server." }),
    c({ category: "performance", id: "scripts", weight: 15, pass: body(f.scripts <= 15), passTitle: "Reasonable number of scripts", failTitle: "Too many scripts", detail: `${f.scripts} external scripts.`, recommendation: "Remove unused plugins and scripts." }),
    c({ category: "performance", id: "lazy", weight: 10, pass: f.images > 3 ? body(f.lazyImages > 0) : null, passTitle: "Images load lazily", failTitle: "All images load at once", detail: `${f.lazyImages} of ${f.images} images use lazy loading.`, recommendation: 'Add loading="lazy" to images below the fold.' }),

    /* conversion */
    c({ category: "conversion", id: "tel", weight: 25, pass: f.telLink ? true : body(false), critical: true, passTitle: "Click-to-call link", failTitle: "No click-to-call button", detail: f.telLink ? "Visitors can call with one tap." : "Phone visitors have to copy the number by hand.", recommendation: "Add a tap-to-call button with the phone number." }),
    c({ category: "conversion", id: "whatsapp", weight: 25, pass: f.whatsappLink ? true : body(false), passTitle: "WhatsApp link", failTitle: "No WhatsApp button", detail: f.whatsappLink ? "Visitors can message on WhatsApp in one tap." : "Most customers here prefer to message on WhatsApp before calling.", recommendation: "Add a WhatsApp chat button (wa.me link)." }),
    c({ category: "conversion", id: "contact", weight: 15, pass: f.formOrEmail ? true : body(false), passTitle: "Contact form or email", failTitle: "No contact form or email link", detail: "", recommendation: "Add a simple enquiry form or an email link." }),
    c({ category: "conversion", id: "location", weight: 15, pass: f.addressOrMap ? true : body(false), passTitle: "Address or map shown", failTitle: "No address or map", detail: "", recommendation: "Show the address with an embedded Google Map." }),
    c({ category: "conversion", id: "hours", weight: 10, pass: f.openingHours ? true : body(false), passTitle: "Opening hours shown", failTitle: "No opening hours", detail: "", recommendation: "List opening hours on the home page." }),
    c({ category: "conversion", id: "cta", weight: 10, pass: f.callToAction ? true : body(false), passTitle: "Clear call to action", failTitle: "No clear call to action", detail: "", recommendation: "Add a clear button like 'Order now' or 'Book a table'." }),

    /* functionality */
    c({ category: "functionality", id: "links", weight: 60, pass: i.brokenLinks && i.brokenLinks.checked ? i.brokenLinks.broken === 0 : null, critical: (i.brokenLinks?.broken ?? 0) > 1, passTitle: "Internal links work", failTitle: "Broken links", detail: i.brokenLinks ? `${i.brokenLinks.broken} of ${i.brokenLinks.checked} sampled links are broken.` : "", recommendation: "Fix or remove broken links." }),
    c({ category: "functionality", id: "favicon", weight: 20, pass: f.favicon || i.faviconFile === true ? true : i.faviconFile === false ? false : null, passTitle: "Has a site icon", failTitle: "No site icon (favicon)", detail: "", recommendation: "Add the logo as a favicon." }),
    c({ category: "functionality", id: "placeholder", weight: 20, pass: body(!f.placeholderText), critical: f.placeholderText, passTitle: "No leftover template text", failTitle: "Leftover template text", detail: "The page still has template text such as 'Lorem ipsum'.", recommendation: "Replace template text with real content." }),
  ];
}

export function assemble(i: AuditInputs, businessId: string, now = new Date().toISOString()): WebsiteAudit {
  const checks = buildChecks(i);
  const keys: AuditCategoryKey[] = ["design_ux", "mobile", "performance", "seo", "security", "conversion", "functionality"];

  const categories: AuditCategory[] = keys.map((key) => {
    if (key === "design_ux") return { key, label: LABELS[key], score: null, origin: "ai", findings: [] };
    const mine = checks.filter((x) => x.category === key);
    const known = mine.filter((x) => x.pass !== null);
    const total = known.reduce((a, x) => a + x.weight, 0);
    let score = total ? Math.round((known.filter((x) => x.pass).reduce((a, x) => a + x.weight, 0) / total) * 100) : null;
    if (key === "performance" && i.pageSpeed) score = Math.round(((score ?? i.pageSpeed.performance) + i.pageSpeed.performance) / 2);
    const findings: AuditFinding[] = known.map((x) => ({
      id: `${key}_${x.id}`,
      title: x.pass ? x.passTitle : x.failTitle,
      detail: x.detail,
      severity: x.pass ? "pass" : x.critical ? "critical" : "warning",
      origin: "measured",
      ...(x.pass ? {} : { recommendation: x.recommendation }),
    }));
    if (key === "performance" && i.pageSpeedError) findings.push({ id: "performance_pagespeed", title: "Mobile speed not measured", detail: `Google PageSpeed was unavailable (${i.pageSpeedError}).`, severity: "warning", origin: "measured" });
    // Worst first, passes last.
    const rank = { critical: 0, warning: 1, pass: 2 } as const;
    findings.sort((a, b) => rank[a.severity] - rank[b.severity]);
    return { key, label: LABELS[key], score, origin: "measured", findings };
  });

  const scored = categories.filter((c) => c.score != null);
  const wsum = scored.reduce((a, c) => a + CATEGORY_WEIGHT[c.key], 0);
  const overallScore = wsum ? Math.round(scored.reduce((a, c) => a + (c.score ?? 0) * CATEGORY_WEIGHT[c.key], 0) / wsum) : null;

  const https = i.page.finalUrl.startsWith("https://");
  const metrics: AuditMetric[] = [
    { label: "HTTPS / valid TLS", value: !https ? "No HTTPS" : i.tls && !i.tls.valid ? `Invalid certificate (${i.tls.error})` : "Yes", target: "Valid", ok: https && (i.tls ? i.tls.valid : true) },
    { label: "Viewport meta tag", value: /device-width/i.test(i.facts.viewport ?? "") ? "Present" : i.facts.viewport ? `Not mobile-friendly (${i.facts.viewport})` : "Missing", target: "Present", ok: /device-width/i.test(i.facts.viewport ?? "") },
    { label: "Server response time", value: `${i.page.ttfbMs} ms`, target: "≤ 800 ms", ok: i.page.ttfbMs <= 800 },
    { label: "HTML size", value: `${i.page.truncated ? ">" : ""}${Math.round(i.page.bytes / 1024)} KB`, target: "≤ 200 KB", ok: !i.page.truncated && i.page.bytes <= 200 * 1024 },
  ];
  if (https && i.tls?.daysLeft != null) metrics.push({ label: "SSL certificate expires", value: `in ${i.tls.daysLeft} days`, target: "> 14 days", ok: i.tls.daysLeft > 14 });
  if (i.brokenLinks?.checked) metrics.push({ label: "Broken internal links", value: `${i.brokenLinks.broken} of ${i.brokenLinks.checked}`, target: "0", ok: i.brokenLinks.broken === 0 });
  if (i.pageSpeed) {
    const p = i.pageSpeed;
    // Label kept as "Largest Contentful Paint" so src/lib/scoring.ts picks it up.
    if (p.lcpMs != null) metrics.push({ label: "Largest Contentful Paint", value: `${(p.lcpMs / 1000).toFixed(1)}s`, target: "≤ 2.5s", ok: p.lcpMs <= 2500 });
    if (p.cls != null) metrics.push({ label: "Cumulative Layout Shift", value: p.cls.toFixed(2), target: "≤ 0.1", ok: p.cls <= 0.1 });
    if (p.totalBytes != null) metrics.push({ label: "Total page weight", value: `${(p.totalBytes / 1_000_000).toFixed(1)} MB`, target: "≤ 2 MB", ok: p.totalBytes <= 2_000_000 });
    metrics.push({ label: "Mobile performance (PageSpeed)", value: `${p.performance}/100`, target: "≥ 90", ok: p.performance >= 90 });
  }

  const worst = categories.flatMap((c) => c.findings).filter((x) => x.severity === "critical");
  const fallback = categories.flatMap((c) => c.findings).filter((x) => x.severity === "warning");
  const top = [...worst, ...fallback].slice(0, 3).map((x) => x.title.toLowerCase());
  const level = overallScore == null ? "medium" : overallScore < 50 ? "high" : overallScore < 70 ? "medium" : "low";
  const jsNote = i.facts.clientRendered ? " Content is built by JavaScript, so on-page content checks (headings, buttons, hours) were skipped, not failed." : "";
  const summary = (top.length ? `Biggest issues: ${top.join("; ")}.` : "No major issues found.") + jsNote;

  return { id: `audit_${businessId}_${Date.parse(now).toString(36)}`, businessId, url: i.page.finalUrl, overallScore, createdAt: now, categories, metrics, redesignOpportunity: { level, summary } };
}

/* ---------------- the tool ---------------- */

export function createAuditWebsite(deps: WebDeps = defaultWebDeps, opts: AuditOptions = {}) {
  const maxExtra = opts.maxExtraRequests ?? 10;

  return async function audit_website({ businessId, url }: { businessId: string; url: string }, ctx: ToolContext): Promise<WebsiteAudit> {
    const { business } = ctx.memory.get(businessId);
    const fetchOpts = { timeoutMs: opts.timeoutMs ?? 15_000 };

    let page: Fetched;
    try {
      page = await safeFetch(url, deps, fetchOpts, ctx.signal);
    } catch (err) {
      if (err instanceof Blocked) throw new ToolError(err.message, false);
      if (err instanceof NotFound) throw new ToolError(`Can't audit: ${err.message}`, false);
      if (err instanceof ToolError) throw err;
      throw new ToolError(`Can't load ${url}: ${isTimeout(err) ? "timed out" : (err as Error).message}`, true);
    }
    if (page.status >= 400) throw new ToolError(`Can't audit: ${url} returned HTTP ${page.status}`, page.status >= 500);

    const final = new URL(page.finalUrl);
    const facts = readPage(page.html, page.finalUrl, business.city);
    let budget = maxExtra;
    // Small extra requests; each one failing just means "couldn't measure".
    const extra = async <T>(fn: () => Promise<T>): Promise<T | null> => {
      if (budget-- <= 0) return null;
      try {
        return await fn();
      } catch {
        return null;
      }
    };
    const small = { timeoutMs: 8000, maxBytes: 50_000 };
    const origin = `${final.protocol}//${final.host}`;

    const [tls, httpRedirect, robots, sitemap, favicon, linkResults, ps] = await Promise.all([
      final.protocol === "https:" && deps.tls ? extra(() => deps.tls!(final.hostname)) : Promise.resolve(null),
      final.protocol === "https:" ? extra(async () => (await safeFetch(`http://${final.host}/`, deps, small, ctx.signal)).finalUrl.startsWith("https://")) : Promise.resolve(null),
      extra(async () => {
        const r = await safeFetch(`${origin}/robots.txt`, deps, small, ctx.signal);
        return r.status === 200 && !/<html/i.test(r.html);
      }),
      extra(async () => {
        const r = await safeFetch(`${origin}/sitemap.xml`, deps, small, ctx.signal);
        return r.status === 200 && /<(?:urlset|sitemapindex)\b/i.test(r.html);
      }),
      facts.favicon ? Promise.resolve(true) : extra(async () => (await safeFetch(`${origin}/favicon.ico`, deps, { ...small, method: "HEAD" }, ctx.signal)).status === 200),
      Promise.all(facts.internalLinks.slice(0, 4).map((l) => extra(async () => (await safeFetch(l, deps, { ...small, maxBytes: 2048 }, ctx.signal)).status < 400))),
      opts.pageSpeed
        ? runPageSpeed(page.finalUrl, deps, opts.pageSpeed, ctx.signal).then(
            (r) => ({ r, e: null as string | null }),
            (e: Error) => ({ r: null, e: e.message }),
          )
        : Promise.resolve(null),
    ]);

    const checked = linkResults.filter((x): x is boolean => x !== null);
    return assemble(
      {
        url,
        page,
        facts,
        tls,
        httpRedirectsToHttps: httpRedirect,
        robotsTxt: robots,
        sitemap,
        brokenLinks: checked.length ? { checked: checked.length, broken: checked.filter((ok) => !ok).length } : null,
        faviconFile: favicon,
        pageSpeed: ps?.r ?? null,
        pageSpeedError: ps?.e ?? null,
      },
      businessId,
    );
  };
}
