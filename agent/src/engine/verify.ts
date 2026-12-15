/**
 * Website verdict: deterministic rules, no AI.
 *
 * Rule from docs/INTEGRATION.md: a business is "no_website" only when several
 * independent sources agree. An empty Maps website field alone is never
 * enough. Anything in between is "needs_verification", with the domains we
 * couldn't rule out listed in alternativeDomains.
 */
import type { EvidenceItem, WebsiteVerification } from "../../../src/types/index";
import type { BusinessNotes } from "./memory";
import type { VerifyResult } from "../tools/schemas";

/** ai_lookup = a URL the AI investigator chose to check. */
export type UrlOrigin = "listing" | "web_search" | "social_bio" | "domain_guess" | "ai_lookup";

export interface UrlCheck {
  origin: UrlOrigin;
  url: string;
  /** null = the verify_website tool failed, so this check proves nothing */
  result: VerifyResult | null;
}

export type Verdict = "has_website" | "no_website" | "inconclusive";

/** Minimum number of agreeing sources before we say "no website". */
export const MIN_SOURCES_FOR_NO_WEBSITE = 3;

const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
};

/** URLs worth checking for one business, deduplicated by domain. */
export function candidateUrls(notes: BusinessNotes, depth: "quick" | "standard" | "deep"): { origin: UrlOrigin; url: string }[] {
  const out: { origin: UrlOrigin; url: string }[] = [];
  const seen = new Set<string>();
  const add = (origin: UrlOrigin, url: string) => {
    const h = host(url);
    if (seen.has(h)) return;
    seen.add(h);
    out.push({ origin, url });
  };
  if (notes.candidate.listedWebsite) add("listing", notes.candidate.listedWebsite);
  for (const d of notes.search?.possibleOfficialDomains ?? []) add("web_search", d.startsWith("http") ? d : `https://${d}`);
  for (const l of notes.socials?.websiteLinks ?? []) add("social_bio", l);

  // Nothing found anywhere: try the obvious domain names before concluding.
  if (out.length === 0 && depth !== "quick") {
    const slug = notes.candidate.name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "");
    const tlds = depth === "deep" ? [".com", ".com.ng", ".ng"] : [".com", ".com.ng"];
    for (const t of tlds) add("domain_guess", `https://${slug}${t}`);
  }
  return out;
}

export interface WebsiteDecision {
  verdict: Verdict;
  website: WebsiteVerification;
  /** The site to audit when verdict is has_website. */
  auditUrl: string | null;
  https: boolean | null;
}

export function decideWebsite(notes: BusinessNotes, checks: UrlCheck[], now: string): WebsiteDecision {
  const evidence: EvidenceItem[] = [];
  const sources: string[] = [];
  const ev = (source: string, finding: string, supports: EvidenceItem["supports"]) => {
    evidence.push({ source, finding, supports, checkedAt: now });
    if (!sources.includes(source)) sources.push(source);
  };

  // 1. What each source said on its own.
  const listed = notes.candidate.listedWebsite;
  if (listed) ev("Google Maps listing", `Listing links to ${host(listed)}`, "has_website");
  else ev("Google Maps listing", "No website on the listing", "no_website");

  if (notes.search === undefined) ev("Web search", "Search failed, no result", "inconclusive");
  else if (notes.search.possibleOfficialDomains.length) ev("Web search", `Possible own domain: ${notes.search.possibleOfficialDomains.join(", ")}`, "has_website");
  else ev("Web search", `${notes.search.results.length} results, none look like the business's own site`, "no_website");

  if (notes.socials === undefined) ev("Social profiles", "Social search failed, no result", "inconclusive");
  else if (notes.socials.websiteLinks.length) ev("Social profiles", `Bio links to ${notes.socials.websiteLinks.map(host).join(", ")}`, "has_website");
  else ev("Social profiles", notes.socials.profiles.length ? `${notes.socials.profiles.length} profile(s), no website link in bio` : "No profiles found", "no_website");

  // 2. What happened when we actually loaded each URL.
  const working: UrlCheck[] = [];
  const unconfirmed: string[] = [];
  let guessesRuledOut = 0;
  let guessesTried = 0;
  for (const c of checks) {
    const label = c.origin === "domain_guess" ? "Domain check" : c.origin === "ai_lookup" ? "Follow-up check" : "Website check";
    // Guesses and AI follow-ups that fail rule a domain out; a failed listed/found site stays a doubt.
    const ruledOutIfDead = c.origin === "domain_guess" || c.origin === "ai_lookup";
    if (c.origin === "domain_guess") guessesTried++;
    const r = c.result;
    if (!r) {
      ev(label, `Could not check ${host(c.url)} (tool failed)`, "inconclusive");
      unconfirmed.push(host(c.url));
    } else if (!r.reachable) {
      ev(label, `${host(c.url)} does not load${r.httpStatus ? ` (HTTP ${r.httpStatus})` : ""}`, ruledOutIfDead ? "no_website" : "inconclusive");
      if (c.origin === "domain_guess") guessesRuledOut++;
      else if (!ruledOutIfDead) unconfirmed.push(host(c.url));
    } else if (r.parked) {
      ev(label, `${host(c.url)} is a parked or placeholder page`, "no_website");
      if (c.origin === "domain_guess") guessesRuledOut++;
    } else if (r.belongsToBusiness === "no") {
      ev(label, r.thirdPartyPage ? `${host(c.url)} is a listing on another site, not their own website` : `${host(c.url)} loads but belongs to someone else`, "no_website");
      if (c.origin === "domain_guess") guessesRuledOut++;
    } else {
      ev(label, `${host(c.url)} loads${r.belongsToBusiness === "yes" ? " and mentions the business" : ", ownership not confirmed"}`, r.belongsToBusiness === "yes" ? "has_website" : "inconclusive");
      working.push(c);
    }
  }

  const base = { sourcesInvestigated: sources, evidence, verifiedAt: now };

  // 3. Decide.
  const confirmed = working.find((c) => c.result?.belongsToBusiness === "yes");
  // A working site the business itself points to (listing or bio) counts even if the page text didn't match.
  const selfLinked = working.find((c) => c.origin === "listing" || c.origin === "social_bio");
  const site = confirmed ?? selfLinked;
  if (site?.result) {
    const url = site.result.finalUrl ?? site.url;
    return {
      verdict: "has_website",
      website: { ...base, status: "needs_verification", url, confidence: confirmed ? "high" : "medium", alternativeDomains: [] },
      auditUrl: url,
      https: site.result.https,
    };
  }

  const pointsToSite = evidence.some((e) => e.supports === "has_website");
  const leftovers = [...unconfirmed, ...working.map((c) => host(c.url))];
  if (pointsToSite || leftovers.length) {
    return {
      verdict: "inconclusive",
      website: { ...base, status: "needs_verification", url: null, confidence: "low", alternativeDomains: [...new Set(leftovers)] },
      auditUrl: null,
      https: null,
    };
  }

  // Count independent sources that say "no website". Domain guesses count as one source, and only if all were ruled out.
  const agreeing = new Set(evidence.filter((e) => e.supports === "no_website" && e.source !== "Domain check" && e.source !== "Follow-up check").map((e) => e.source));
  if (guessesTried > 0 && guessesRuledOut === guessesTried) agreeing.add("Domain check");

  if (agreeing.size >= MIN_SOURCES_FOR_NO_WEBSITE) {
    return {
      verdict: "no_website",
      website: { ...base, status: "no_website", url: null, confidence: agreeing.size >= 4 ? "high" : "medium", alternativeDomains: [] },
      auditUrl: null,
      https: null,
    };
  }
  return {
    verdict: "inconclusive",
    website: { ...base, status: "needs_verification", url: null, confidence: "low", alternativeDomains: [] },
    auditUrl: null,
    https: null,
  };
}
