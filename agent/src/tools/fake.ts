/**
 * Fake tools for building and testing the engine without API keys.
 *
 * They simulate a small world of businesses with a hidden "truth" (good site,
 * bad site, dead site, social-only, nothing at all...) and behave like real
 * services do:
 *  - discovery leaks a few results from other cities (like the demo did)
 *  - a city has a limited number of businesses (so shortfalls happen)
 *  - calls randomly fail or return malformed data, to exercise retries
 *
 * Seeded, so the same settings give the same world every run.
 */
import type { WebsiteAudit } from "../../../src/types/index";
import { builtinTools } from "./builtin";
import { ToolError, type ToolImplementations } from "./registry";
import type { Candidate } from "./schemas";

type Truth = "site_good" | "site_bad" | "site_dead" | "parked" | "social_only" | "nothing";

export interface FakeToolOptions {
  seed?: number;
  /** Chance each call throws a retryable error. Default 0.08. */
  failRate?: number;
  /** Chance each call returns broken data. Default 0.02. */
  malformedRate?: number;
  /** Simulated latency range in ms. Default [20, 120]. */
  latencyMs?: [number, number];
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ["Mama", "Iya", "Royal", "Golden", "Chop", "Tasty", "De", "Prime", "Bukka", "Grace", "Divine", "Urban", "Classic", "Eko", "Oluyole", "Sunny", "Crown", "Amala"];
const SECOND = ["Kitchen", "Spot", "Place", "Lounge", "Hub", "Express", "Corner", "Palace", "Grill", "Cafe", "House", "Joint"];
const AREAS: Record<string, string[]> = {
  ibadan: ["Bodija", "Ring Road", "Dugbe", "Challenge", "Mokola", "Jericho"],
  lagos: ["Lekki", "Yaba", "Ikeja", "Surulere", "Ajah", "Victoria Island"],
  abuja: ["Wuse", "Garki", "Maitama", "Gwarinpa"],
  "port harcourt": ["GRA", "Trans Amadi", "Rumuola", "D-Line"],
};
const OTHER_CITIES = ["Lagos", "Abuja"];

interface FakeBusiness {
  candidate: Candidate;
  truth: Truth;
  domain: string;
  /** whether web search surfaces the domain */
  searchFindsIt: boolean;
  /** whether the Maps listing has the website field filled */
  onListing: boolean;
  /** whether a social bio links to the site */
  inBio: boolean;
  socialCount: number;
}

export function createFakeTools(opts: FakeToolOptions = {}): ToolImplementations {
  const seed = opts.seed ?? 42;
  const failRate = opts.failRate ?? 0.08;
  const malformedRate = opts.malformedRate ?? 0.02;
  const [minMs, maxMs] = opts.latencyMs ?? [20, 120];
  const chaos = rng(seed ^ 0x9e3779b9);
  const world = new Map<string, FakeBusiness>();

  const flaky = async (tool: string) => {
    await new Promise((r) => setTimeout(r, minMs + chaos() * (maxMs - minMs)));
    if (chaos() < failRate) throw new ToolError(`${tool}: simulated network error`, true);
  };
  const maybeBreak = <T extends object>(v: T): T => (chaos() < malformedRate ? ({ ...v, __broken: true, ...(Object.fromEntries(Object.keys(v).slice(0, 1).map((k) => [k, undefined]))) } as T) : v);

  function cityPool(city: string, category: string): FakeBusiness[] {
    const key = city.toLowerCase().trim();
    const r = rng(hash(`${seed}:${key}:${category.toLowerCase()}`));
    const size = 8 + Math.floor(r() * 18); // 8-25 businesses: big targets will fall short
    const areas = AREAS[key] ?? ["Central", "Market Road", "Old Town"];
    const truths: Truth[] = ["site_good", "site_bad", "site_bad", "site_dead", "parked", "social_only", "social_only", "nothing", "nothing", "nothing"];
    const out: FakeBusiness[] = [];
    const names = new Set<string>();
    for (let i = 0; i < size; i++) {
      let name = "";
      do name = `${FIRST[Math.floor(r() * FIRST.length)]} ${SECOND[Math.floor(r() * SECOND.length)]}`;
      while (names.has(name));
      names.add(name);
      const truth = truths[Math.floor(r() * truths.length)];
      const area = areas[Math.floor(r() * areas.length)];
      const placeId = `fake_${hash(`${key}:${name}`).toString(36)}`;
      const hasDomain = truth === "site_good" || truth === "site_bad" || truth === "site_dead" || truth === "parked";
      const b: FakeBusiness = {
        candidate: {
          placeId,
          name,
          category,
          address: `${1 + Math.floor(r() * 120)} ${area} Road, ${area}, ${city}`,
          city: city.replace(/\b\w/g, (c) => c.toUpperCase()),
          country: "Nigeria",
          coordinates: { lat: 7.38 + r() * 0.1, lng: 3.9 + r() * 0.1 },
          phone: `+234 80${Math.floor(r() * 10)} ${Math.floor(100 + r() * 900)} ${Math.floor(1000 + r() * 9000)}`,
          googleRating: Math.round((3.2 + r() * 1.7) * 10) / 10,
          reviewCount: Math.floor(r() * 450),
          listedWebsite: null,
        },
        truth,
        domain: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "")}.com.ng`,
        searchFindsIt: hasDomain && r() < 0.7,
        onListing: hasDomain && r() < 0.5,
        inBio: (truth === "site_good" || truth === "site_bad") && r() < 0.4,
        socialCount: truth === "nothing" ? (r() < 0.3 ? 1 : 0) : truth === "social_only" ? 1 + Math.floor(r() * 3) : Math.floor(r() * 3),
      };
      if (b.onListing) b.candidate.listedWebsite = `https://${b.domain}`;
      out.push(b);
      world.set(placeId, b);
    }
    return out;
  }

  const lookup = (id: string) => {
    const b = world.get(id);
    if (!b) throw new ToolError(`Unknown business ${id}`, false);
    return b;
  };

  const fake: Omit<ToolImplementations, keyof typeof builtinTools> = {
    async discover_businesses({ location, category, limit, pageToken }) {
      await flaky("discover_businesses");
      const city = (location.split(",")[0] ?? location).trim();
      const pool = cityPool(city, category);
      const offset = pageToken ? Number(pageToken) : 0;
      const page = pool.slice(offset, offset + limit).map((b) => b.candidate);
      // Like the real demo: the first page leaks a few results from other cities.
      if (offset === 0) {
        for (const other of OTHER_CITIES) page.splice(1, 0, ...cityPool(other, category).slice(0, 2).map((b) => b.candidate));
      }
      const next = offset + limit < pool.length ? String(offset + limit) : null;
      return maybeBreak({ businesses: page, nextPageToken: next });
    },

    async search_business_online({ businessId }) {
      await flaky("search_business_online");
      const b = lookup(businessId);
      const results = [
        { title: `${b.candidate.name} - ${b.candidate.city} | BusinessList`, url: `https://www.businesslist.com.ng/company/${businessId}`, snippet: `${b.candidate.category} in ${b.candidate.address}` },
        { title: `${b.candidate.name} reviews`, url: `https://www.tripadvisor.com/${businessId}`, snippet: `${b.candidate.reviewCount} reviews` },
      ];
      if (b.searchFindsIt) results.unshift({ title: b.candidate.name, url: `https://${b.domain}`, snippet: `Welcome to ${b.candidate.name}` });
      return maybeBreak({ results, possibleOfficialDomains: b.searchFindsIt ? [b.domain] : [] });
    },

    async find_social_profiles({ businessId }) {
      await flaky("find_social_profiles");
      const b = lookup(businessId);
      const nets = ["instagram", "facebook", "tiktok"] as const;
      const handle = b.candidate.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
      const profiles = nets.slice(0, b.socialCount).map((network, i) => ({
        network,
        url: `https://www.${network}.com/${handle}`,
        followers: 200 + ((hash(handle) >> i) % 9000),
        lastPostAt: new Date(Date.now() - ((hash(handle + i) % 90) + 1) * 86_400_000).toISOString(),
      }));
      return maybeBreak({ profiles, websiteLinks: b.inBio && profiles.length ? [`https://${b.domain}`] : [] });
    },

    async verify_website({ businessId, url }) {
      await flaky("verify_website");
      const b = lookup(businessId);
      const host = new URL(url).hostname.replace(/^www\./, "");
      const dead = { url, reachable: false, httpStatus: null, finalUrl: null, https: false, parked: false, belongsToBusiness: "unknown" as const };
      if (host !== b.domain) {
        // A guessed domain: usually nothing there, sometimes another company's site.
        return hash(host) % 5 === 0 ? { url, reachable: true, httpStatus: 200, finalUrl: url, https: true, parked: false, belongsToBusiness: "no" as const } : dead;
      }
      switch (b.truth) {
        case "site_good":
          return { url, reachable: true, httpStatus: 200, finalUrl: `https://www.${b.domain}/`, https: true, parked: false, belongsToBusiness: "yes" as const };
        case "site_bad":
          return { url, reachable: true, httpStatus: 200, finalUrl: `http://${b.domain}/`, https: false, parked: false, belongsToBusiness: "yes" as const };
        case "site_dead":
          return { ...dead, httpStatus: 503 };
        case "parked":
          return { url, reachable: true, httpStatus: 200, finalUrl: url, https: true, parked: true, belongsToBusiness: "unknown" as const };
        default:
          return dead;
      }
    },

    async audit_website({ businessId, url }) {
      await flaky("audit_website");
      const b = lookup(businessId);
      const r = rng(hash(url));
      const good = b.truth === "site_good";
      const s = (lo: number, hi: number) => Math.round(lo + r() * (hi - lo));
      const cats = {
        design_ux: good ? s(70, 92) : s(25, 55),
        mobile: good ? s(72, 95) : s(20, 58),
        performance: good ? s(65, 90) : s(15, 50),
        seo: good ? s(60, 90) : s(20, 55),
        security: good ? s(80, 100) : s(10, 45),
        conversion: good ? s(55, 85) : s(20, 50),
        functionality: good ? s(70, 95) : s(30, 65),
      };
      const overall = Math.round(Object.values(cats).reduce((a, x) => a + x, 0) / 7);
      const lcp = (good ? 1.4 + r() * 1.2 : 3 + r() * 4).toFixed(1);
      const label: Record<keyof typeof cats, string> = { design_ux: "Design & UX", mobile: "Mobile", performance: "Performance", seo: "SEO", security: "Security", conversion: "Conversion", functionality: "Functionality" };
      const aiCats = new Set(["design_ux", "conversion"]);
      const audit: WebsiteAudit = {
        id: `audit_${businessId}`,
        businessId,
        url,
        overallScore: overall,
        createdAt: new Date().toISOString(),
        categories: (Object.keys(cats) as (keyof typeof cats)[]).map((key) => ({
          key,
          label: label[key],
          score: cats[key],
          origin: aiCats.has(key) ? "ai" : "measured",
          findings: [
            {
              id: `${key}_1`,
              title: cats[key] >= 60 ? `${label[key]} looks fine` : `${label[key]} needs work`,
              detail: `Simulated ${aiCats.has(key) ? "assessment" : "measurement"}: ${cats[key]}/100.`,
              severity: cats[key] >= 60 ? "pass" : cats[key] >= 40 ? "warning" : "critical",
              origin: aiCats.has(key) ? "ai" : "measured",
            },
          ],
        })),
        metrics: [
          { label: "Largest Contentful Paint", value: `${lcp}s`, target: "≤ 2.5s", ok: Number(lcp) <= 2.5 },
          { label: "HTTPS / valid TLS", value: good ? "Yes" : "No HTTPS", target: "Valid", ok: good },
          { label: "Viewport meta tag", value: cats.mobile > 50 ? "Present" : "Missing", target: "Present", ok: cats.mobile > 50 },
        ],
        redesignOpportunity: overall < 50 ? { level: "high", summary: "Slow, insecure and weak on mobile." } : overall < 70 ? { level: "medium", summary: "Works, but loses visitors on mobile." } : { level: "low", summary: "In good shape." },
      };
      return maybeBreak(audit);
    },
  };

  return { ...fake, ...builtinTools };
}
