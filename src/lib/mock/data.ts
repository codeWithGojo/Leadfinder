/**
 * DEVELOPMENT SAMPLE DATA — fictional businesses generated from a fixed seed.
 * Never imported by the live API adapter. Nothing here is real.
 */
import { scoreBreakdown } from "@/lib/scoring";
import type {
  Account,
  AdminOverview,
  AuditCategory,
  AuditCategoryKey,
  Business,
  Confidence,
  EvidenceItem,
  SavedLead,
  WebsiteAudit,
  WebsiteStatus,
} from "@/types";

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const rand = mulberry32(20261210);
const pick = <T,>(arr: readonly T[], r = rand) => arr[Math.floor(r() * arr.length)];
const between = (a: number, b: number, r = rand) => Math.round(a + r() * (b - a));

const LOCATIONS = [
  { city: "Johannesburg", country: "South Africa", dial: "+27 11", lat: -26.2, lng: 28.04, streets: ["Jan Smuts Ave", "Rivonia Rd", "7th Street", "Bree St"] },
  { city: "Cape Town", country: "South Africa", dial: "+27 21", lat: -33.92, lng: 18.42, streets: ["Bree Street", "Long Street", "Kloof St", "Main Rd"] },
  { city: "Accra", country: "Ghana", dial: "+233 30", lat: 5.6, lng: -0.19, streets: ["Oxford St", "Liberation Rd", "Ring Rd Central", "Spintex Rd"] },
  { city: "Lagos", country: "Nigeria", dial: "+234 1", lat: 6.52, lng: 3.38, streets: ["Admiralty Way", "Awolowo Rd", "Allen Ave", "Adeola Odeku St"] },
  { city: "Nairobi", country: "Kenya", dial: "+254 20", lat: -1.29, lng: 36.82, streets: ["Ngong Rd", "Moi Ave", "Waiyaki Way", "Kimathi St"] },
  { city: "Abuja", country: "Nigeria", dial: "+234 9", lat: 9.06, lng: 7.49, streets: ["Aminu Kano Cres", "Adetokunbo Ademola Cres", "Gimbiya St"] },
  { city: "Kumasi", country: "Ghana", dial: "+233 32", lat: 6.69, lng: -1.62, streets: ["Harper Rd", "Prempeh II St", "Lake Rd"] },
  { city: "Mombasa", country: "Kenya", dial: "+254 41", lat: -4.04, lng: 39.67, streets: ["Moi Ave", "Nyali Rd", "Links Rd"] },
  { city: "Durban", country: "South Africa", dial: "+27 31", lat: -29.86, lng: 31.02, streets: ["Florida Rd", "Musgrave Rd", "Smith St"] },
  { city: "Cairo", country: "Egypt", dial: "+20 2", lat: 30.04, lng: 31.24, streets: ["Talaat Harb St", "26th of July St", "Road 9", "Abbas El Akkad St"] },
  { city: "Alexandria", country: "Egypt", dial: "+20 3", lat: 31.2, lng: 29.92, streets: ["Fouad St", "Corniche Rd", "Syria St"] },
] as const;

const TLD: Record<string, string> = { "South Africa": ".co.za", Ghana: ".com.gh", Nigeria: ".ng", Kenya: ".co.ke", Egypt: ".com.eg" };

const CATEGORIES = {
  Restaurant: { a: ["Ember", "Saffron", "Copper Pot", "Baobab", "Jollof", "Marula", "Tamarind", "Kola"], b: ["Kitchen", "Grill", "Bistro", "Eatery", "Table"] },
  Hotel: { a: ["Harbour", "Acacia", "Meridian", "Savanna", "Coral", "Palm Court"], b: ["Hotel", "Suites", "Lodge", "Guesthouse"] },
  "Dental clinic": { a: ["Bright", "Smile", "Pearl", "Northside", "Clearview"], b: ["Dental", "Dental Studio", "Dentistry"] },
  Salon: { a: ["Velvet", "Crown", "Glow", "Halo", "Mane"], b: ["Salon", "Hair Studio", "Beauty Bar"] },
  Gym: { a: ["Iron", "Pulse", "Summit", "Forge", "Core"], b: ["Fitness", "Gym", "Athletics"] },
  "Auto repair": { a: ["Precision", "Torque", "Southgate", "Express", "Highway"], b: ["Auto", "Motors", "Garage"] },
  Bakery: { a: ["Golden Crust", "Flour & Co", "Morning", "Sugarloaf"], b: ["Bakery", "Patisserie", "Bakehouse"] },
  "Law firm": { a: ["Mensah", "Okafor", "Nkosi", "Kamau", "Adeyemi"], b: ["& Partners", "Attorneys", "Legal"] },
} as const;

export const CATEGORY_NAMES = Object.keys(CATEGORIES);
export const CITY_NAMES: string[] = LOCATIONS.map((l) => l.city);
export const COUNTRY_NAMES: string[] = [...new Set(LOCATIONS.map((l) => l.country))];

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 10, 9, 0, 0);
const iso = (t: number) => new Date(t).toISOString();

function slug(s: string) {
  return s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "");
}

function buildEvidence(status: WebsiteStatus, name: string, url: string | null, t: number): EvidenceItem[] {
  const at = iso(t);
  if (status === "no_website")
    return [
      { source: "Google Business Profile", finding: "No website field on listing", supports: "no_website", checkedAt: at },
      { source: "Domain search", finding: `No registered domain matching “${name}” (.com, ccTLD, .co)`, supports: "no_website", checkedAt: at },
      { source: "Facebook page", finding: "Page lists phone and WhatsApp only, no external link", supports: "no_website", checkedAt: at },
      { source: "Web search (top 20 results)", finding: "Only directory listings returned", supports: "no_website", checkedAt: at },
    ];
  if (status === "needs_verification")
    return [
      { source: "Google Business Profile", finding: "No website field on listing", supports: "no_website", checkedAt: at },
      { source: "Domain search", finding: "Possible match found but parked / under construction", supports: "inconclusive", checkedAt: at },
      { source: "Instagram bio", finding: "Linktree link — no owned domain", supports: "inconclusive", checkedAt: at },
    ];
  return [
    { source: "Google Business Profile", finding: `Website listed: ${url}`, supports: "has_website", checkedAt: at },
    { source: "HTTP check", finding: "Domain resolves and returns 200 OK", supports: "has_website", checkedAt: at },
    { source: "Content match", finding: "Business name and phone appear on homepage", supports: "has_website", checkedAt: at },
  ];
}

function makeBusinesses(count: number): Business[] {
  const out: Business[] = [];
  const used = new Set<string>();
  let i = 0;
  while (out.length < count && i < count * 6) {
    i++;
    const cat = pick(CATEGORY_NAMES) as keyof typeof CATEGORIES;
    const loc = pick(LOCATIONS);
    const name = `${pick(CATEGORIES[cat].a)} ${pick(CATEGORIES[cat].b)}`;
    const key = `${name}-${loc.city}`;
    if (used.has(key)) continue;
    used.add(key);

    const roll = rand();
    const status: WebsiteStatus =
      roll < 0.34 ? "no_website" : roll < 0.68 ? "needs_improvement" : roll < 0.88 ? "good" : "needs_verification";
    const domain = `${slug(name)}${rand() < 0.4 ? ".com" : TLD[loc.country]}`;
    const url = status === "needs_improvement" || status === "good" ? `https://${domain}` : null;
    const presence =
      status === "no_website" ? between(8, 34) : status === "needs_improvement" ? between(30, 62) : status === "good" ? between(70, 94) : between(20, 45);
    const opportunity =
      status === "no_website" ? between(72, 97) : status === "needs_improvement" ? between(55, 88) : status === "good" ? between(12, 38) : between(40, 70);
    const confidence: Confidence = status === "needs_verification" ? "low" : rand() < 0.75 ? "high" : "medium";
    const investigated = NOW - between(0, 26) * DAY - between(0, 23) * 3_600_000;
    const rating = rand() < 0.9 ? Math.round((3.4 + rand() * 1.6) * 10) / 10 : null;

    out.push({
      id: `biz_${hash(key).toString(36)}`,
      name,
      category: cat,
      city: loc.city,
      country: loc.country,
      address: `${between(2, 240)} ${pick(loc.streets)}, ${loc.city}`,
      coordinates: { lat: loc.lat + (rand() - 0.5) * 0.12, lng: loc.lng + (rand() - 0.5) * 0.12 },
      phone: rand() < 0.88 ? `${loc.dial} ${between(100, 999)} ${between(1000, 9999)}` : null,
      email: url && rand() < 0.6 ? `hello@${domain}` : null,
      googleRating: rating,
      reviewCount: rating ? between(6, 1400) : null,
      website: {
        status,
        url,
        confidence,
        sourcesInvestigated: ["Google Business Profile", "Domain search", "Social profiles", "Web search"],
        evidence: buildEvidence(status, name, url, investigated),
        alternativeDomains: status === "needs_verification" ? [domain, `${slug(name)}${loc.city.slice(0, 3).toLowerCase()}.com`] : [],
        verifiedAt: status === "needs_verification" ? null : iso(investigated),
      },
      digitalPresenceScore: presence,
      opportunityScore: opportunity,
      researchConfidence: confidence,
      socials: [
        ...(rand() < 0.8 ? [{ network: "facebook" as const, url: `https://facebook.com/${slug(name)}`, followers: between(80, 12000), lastPostAt: iso(NOW - between(1, 200) * DAY) }] : []),
        ...(rand() < 0.6 ? [{ network: "instagram" as const, url: `https://instagram.com/${slug(name)}`, followers: between(120, 30000), lastPostAt: iso(NOW - between(1, 90) * DAY) }] : []),
      ],
      lastInvestigatedAt: iso(investigated),
      hasAudit: Boolean(url),
      saved: false,
    });
  }
  return out;
}


const AUDIT_LABELS: Record<AuditCategoryKey, string> = {
  design_ux: "Design & UX",
  mobile: "Mobile responsiveness",
  performance: "Performance",
  seo: "SEO",
  security: "Security",
  conversion: "Contact & conversion",
  functionality: "Functionality",
};

export function buildSampleAudit(b: Business): WebsiteAudit | null {
  if (!b.website.url) return null;
  const r = mulberry32(hash(b.id));
  const base = b.website.status === "good" ? 74 : 38;
  const sc = (spread = 26) => Math.max(5, Math.min(99, base + Math.round((r() - 0.3) * spread)));
  const keys = Object.keys(AUDIT_LABELS) as AuditCategoryKey[];
  const measuredKeys: AuditCategoryKey[] = ["mobile", "performance", "seo", "security", "functionality"];

  const categories: AuditCategory[] = keys.map((key) => {
    const score = sc();
    const origin = measuredKeys.includes(key) ? "measured" : "ai";
    const findings = FINDINGS[key].map((f, idx) => {
      const sev = score > 75 ? "pass" : score > 45 ? (idx === 0 ? "warning" : "pass") : idx === 0 ? "critical" : "warning";
      const pass = sev === "pass";
      return {
        id: `${key}-${idx}`,
        title: pass ? f.passTitle : f.title,
        detail: pass ? "Check passed." : f.detail,
        recommendation: pass ? undefined : f.recommendation,
        severity: sev,
        origin,
      } as const;
    });
    return { key, label: AUDIT_LABELS[key], score, origin, findings };
  });
  const scored = categories.map((c) => c.score ?? 0);
  const overall = Math.round(scored.reduce((a, b2) => a + b2, 0) / scored.length);
  const lcp = (1.4 + (100 - overall) / 22).toFixed(1);

  return {
    id: `aud_${b.id}`,
    businessId: b.id,
    url: b.website.url,
    overallScore: overall,
    createdAt: b.lastInvestigatedAt ?? iso(NOW),
    categories,
    metrics: [
      { label: "Largest Contentful Paint", value: `${lcp}s`, target: "≤ 2.5s", ok: Number(lcp) <= 2.5 },
      { label: "Cumulative Layout Shift", value: overall > 60 ? "0.04" : "0.31", target: "≤ 0.1", ok: overall > 60 },
      { label: "Total page weight", value: overall > 60 ? "1.2 MB" : "6.8 MB", target: "≤ 2 MB", ok: overall > 60 },
      { label: "HTTPS / valid TLS", value: overall > 40 ? "Yes" : "Expired cert", target: "Valid", ok: overall > 40 },
      { label: "Viewport meta tag", value: overall > 50 ? "Present" : "Missing", target: "Present", ok: overall > 50 },
    ],
    redesignOpportunity:
      overall < 50
        ? { level: "high", summary: "Site loses mobile visitors before they can call or book. A rebuild focused on speed, mobile layout and a clear booking/call path would have direct revenue impact." }
        : overall < 72
          ? { level: "medium", summary: "Foundations are usable. Targeted improvements to performance, metadata and calls-to-action would lift conversions without a full rebuild." }
          : { level: "low", summary: "Well-maintained site. Opportunity is limited to SEO content and ongoing optimisation retainers." },
  };
}

const FINDINGS: Record<AuditCategoryKey, { title: string; passTitle: string; detail: string; recommendation: string }[]> = {
  design_ux: [
    { title: "Weak visual hierarchy on homepage", passTitle: "Clear visual hierarchy on homepage", detail: "Primary action competes with 6 equally weighted elements above the fold.", recommendation: "Lead with one headline, one supporting line and a single primary CTA." },
    { title: "Inconsistent typography", passTitle: "Consistent typography", detail: "Four font families and 11 font sizes detected across key pages.", recommendation: "Adopt a 2-font, 5-step type scale." },
  ],
  mobile: [
    { title: "Content wider than viewport", passTitle: "Layout fits mobile viewports", detail: "Horizontal scrolling on screens under 400px.", recommendation: "Add a viewport meta tag and replace fixed widths with fluid layout." },
    { title: "Tap targets too small", passTitle: "Tap targets are a comfortable size", detail: "Navigation links are under 32px tall.", recommendation: "Increase tap targets to at least 44×44px." },
  ],
  performance: [
    { title: "Unoptimised hero images", passTitle: "Images are optimised", detail: "Hero image is a 3.9 MB JPEG served at full resolution.", recommendation: "Serve responsive WebP/AVIF images with explicit sizes." },
    { title: "Render-blocking scripts", passTitle: "No render-blocking scripts", detail: "5 synchronous scripts in <head>.", recommendation: "Defer non-critical scripts." },
  ],
  seo: [
    { title: "Missing meta description", passTitle: "Meta descriptions present", detail: "Homepage and 4 inner pages have no meta description.", recommendation: "Write unique 140–160 character descriptions." },
    { title: "No LocalBusiness schema", passTitle: "LocalBusiness schema present", detail: "No structured data for address, hours or phone.", recommendation: "Add LocalBusiness JSON-LD." },
  ],
  security: [
    { title: "Mixed content", passTitle: "All assets served over HTTPS", detail: "Images loaded over HTTP on an HTTPS page.", recommendation: "Serve all assets over HTTPS." },
    { title: "Missing security headers", passTitle: "Security headers configured", detail: "No Content-Security-Policy or HSTS header.", recommendation: "Add HSTS and a baseline CSP." },
  ],
  conversion: [
    { title: "No click-to-call on mobile", passTitle: "Click-to-call available on mobile", detail: "Phone number rendered as plain text.", recommendation: "Use tel: links and a sticky call button on mobile." },
    { title: "Contact form lacks confirmation", passTitle: "Contact form confirms submissions", detail: "Form submits without a success state.", recommendation: "Show confirmation and send an auto-reply." },
  ],
  functionality: [
    { title: "Broken links", passTitle: "No broken internal links", detail: "3 internal links return 404.", recommendation: "Fix or redirect broken URLs." },
    { title: "Outdated copyright and menu", passTitle: "Content recently updated", detail: "Footer shows 2019; menu PDF last updated 2021.", recommendation: "Move menu/pricing into editable HTML pages." },
  ],
};

/** Opportunity scores come from the same model the "Why this lead" panel explains. */
export const SAMPLE_BUSINESSES: Business[] = makeBusinesses(560).map((b) => ({
  ...b,
  opportunityScore: scoreBreakdown(b, buildSampleAudit(b)).total,
}));

/** `now` is the visitor's clock so "follow-ups due today" is always meaningful in the demo. */
export function buildSampleSavedLeads(businesses: Business[], now = NOW): SavedLead[] {
  const statuses = ["new", "contacted", "replied", "meeting", "won", "lost", "contacted", "replied"] as const;
  const top = [...businesses].sort((a, b) => (b.opportunityScore ?? 0) - (a.opportunityScore ?? 0)).slice(0, 18);
  return top.map((b, i) => ({
    id: `lead_${b.id}`,
    businessId: b.id,
    status: statuses[i % statuses.length],
    priority: i < 6 ? "high" : i < 12 ? "medium" : "low",
    followUpAt: i % 4 === 3 ? null : iso(now + ((i % 5) - 1) * DAY),
    createdAt: iso(now - (i + 2) * DAY),
    notes: i % 2 === 0 ? [{ id: `n_${i}`, at: iso(now - i * DAY), body: "Owner answers WhatsApp in the mornings. Mentioned bookings mostly come through Instagram DMs." }] : [],
    outreach:
      i % 6 === 0
        ? []
        : [{ id: `o_${i}`, at: iso(now - (i + 1) * DAY), channel: i % 2 ? "email" : "whatsapp", summary: "Sent intro with audit summary." }],
  }));
}

export const SAMPLE_ACCOUNT: Account = {
  id: "usr_demo",
  name: "Demo User",
  email: "demo@locallead.dev",
  company: "Sample Studio",
  plan: { name: "Growth", price: 39, currency: "USD", renewsAt: iso(NOW + 21 * DAY) },
  usage: [
    { key: "discoveries", label: "Business discoveries", used: 1284, limit: 2000 },
    { key: "audits", label: "Website audits", used: 212, limit: 300 },
    { key: "research_credits", label: "Research runs", used: 61, limit: 100 },
  ],
  invoices: [0, 1, 2, 3].map((i) => ({ id: `inv_00${4 - i}`, date: iso(NOW - (9 + i * 30) * DAY), amount: 39, currency: "USD", status: "paid" as const })),
  integrations: [
    { name: "Supabase auth", status: "not_configured", detail: "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY" },
    { name: "AI research agent", status: "not_configured", detail: "Contract pending with agent team" },
    { name: "Chrome extension", status: "not_configured", detail: "Side panel shares components — not yet published" },
  ],
};

export function buildSampleAdmin(): AdminOverview {
  const r = mulberry32(77);
  const actors = ["ama@studio", "tunde@agency", "lerato@freelance", "system:agent", "wanjiru@sales"];
  const actions = ["Exported leads CSV", "Started research job", "Requested website audit", "Changed plan", "Rotated API key", "Signed in", "Deleted saved lead"];
  return {
    authorized: 1395,
    blocked: 58,
    alerts: 7,
    activeJobs: 4,
    agentHealth: [
      { name: "Discovery agent", status: "operational", latencyMs: 820 },
      { name: "Verification agent", status: "operational", latencyMs: 1310 },
      { name: "Audit runner", status: "degraded", latencyMs: 4200 },
      { name: "Pitch writer", status: "operational", latencyMs: 640 },
    ],
    daily: Array.from({ length: 14 }, (_, i) => ({
      day: new Date(NOW - (13 - i) * DAY).toLocaleDateString("en", { month: "short", day: "numeric" }),
      authorized: Math.round(70 + r() * 60),
      blocked: Math.round(r() * 9),
    })),
    log: Array.from({ length: 12 }, (_, i) => ({
      id: `log_${i}`,
      at: iso(NOW - i * 3_100_000),
      actor: actors[Math.floor(r() * actors.length)],
      action: actions[Math.floor(r() * actions.length)],
      target: SAMPLE_BUSINESSES[Math.floor(r() * 40)].name,
      outcome: r() < 0.82 ? "authorized" : r() < 0.6 ? "blocked" : "alert",
    })),
  };
}

export const SAMPLE_NOW = NOW;
