/**
 * Real verify_website: loads a URL and reports whether it works, whether it's
 * a parked/placeholder page, whether it's a listing on someone else's site,
 * and whether it belongs to the business.
 *
 * No API key needed. Loading goes through http.ts (safety checks on every hop).
 */
import { ToolError, type ToolContext } from "../registry";
import type { VerifyResult } from "../schemas";
import { Blocked, NotFound, defaultWebDeps, isDefinitiveNetworkError, isTimeout, safeFetch, type WebDeps } from "./http";

export { isPrivateAddress } from "./http";
/** Kept for compatibility: the network dependencies. */
export type VerifyDeps = WebDeps;
export interface VerifyOptions {
  timeoutMs?: number;
  maxRedirects?: number;
  maxBytes?: number;
  userAgent?: string;
}
export const defaultDeps: WebDeps = defaultWebDeps;

/* ---------------- page analysis ---------------- */

const PARKED_HOSTS = ["sedo.com", "sedoparking.com", "dan.com", "afternic.com", "hugedomains.com", "parkingcrew.net", "bodis.com", "undeveloped.com", "godaddy.com", "porkbun.com", "namecheap.com", "domainmarket.com"];
const PARKED_TEXT = [
  /domain (name )?(is |may be )?for sale/,
  /buy this domain/,
  /this domain (has been|is) (registered|parked)/,
  /parked (free|domain|page)/,
  /(website|site) (is )?coming soon/,
  /under construction/,
  /account (has been )?suspended/,
  /welcome to nginx/,
  /apache2? (ubuntu )?default page/,
  /it works!/,
  /default (web )?page/,
  /index of \//,
  /future home of something/,
  /web hosting (account|provider)/,
];

export function pageText(html: string): { title: string; text: string } {
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").trim();
  const meta = [...html.matchAll(/<meta[^>]+(?:name|property)=["'](?:description|og:title|og:site_name)["'][^>]+content=["']([^"']*)["']/gi)].map((m) => m[1]);
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"');
  const text = `${title} ${meta.join(" ")} ${body}`.replace(/\s+/g, " ").trim();
  return { title, text };
}

export function looksParked(text: string, finalHost: string): boolean {
  const t = text.toLowerCase();
  if (PARKED_HOSTS.some((h) => finalHost === h || finalHost.endsWith(`.${h}`))) return true;
  if (PARKED_TEXT.some((re) => re.test(t))) return true;
  return text.length < 40; // effectively empty page
}

/** Directories, reviews, socials, delivery and link-in-bio sites: a page there is not the business's own website. */
export const THIRD_PARTY_HOSTS = [
  // directories and listings
  "escapeng.com", "businesslist.com.ng", "vconnect.com", "finelib.com", "nigeriagalleria.com", "connectnigeria.com", "yellowpages.ng", "ngex.com", "nairaland.com", "jiji.ng", "yelp.com", "foursquare.com", "cylex.com.ng", "infobel.com", "dnb.com",
  // reviews and travel
  "tripadvisor.com", "tripadvisor.co.uk", "booking.com", "hotels.ng", "jumia.com.ng", "travelstart.com.ng",
  // delivery and ordering
  "chowdeck.com", "glovoapp.com", "heyfood.africa", "jumia.com", "foodcourt.ng", "ubereats.com",
  // social and messaging
  "facebook.com", "m.facebook.com", "instagram.com", "tiktok.com", "x.com", "twitter.com", "linkedin.com", "youtube.com", "wa.me", "whatsapp.com", "t.me", "snapchat.com", "pinterest.com",
  // link-in-bio and maps
  "linktr.ee", "beacons.ai", "bio.link", "msha.ke", "taplink.cc", "google.com", "maps.app.goo.gl", "goo.gl", "g.page", "business.site", "sites.google.com",
];

export function isKnownThirdParty(host: string): boolean {
  const h = host.toLowerCase().replace(/^www\./, "");
  return THIRD_PARTY_HOSTS.some((t) => h === t || h.endsWith(`.${t}`));
}

/**
 * Directory-page pattern for sites not on the list: the business's name is in
 * the path (/the-waterside-restaurant) but not in the domain (escapeng.com).
 */
export function looksLikeListingPage(url: string, businessName: string): boolean {
  const u = new URL(url);
  const tokens = nameTokens(businessName);
  if (!tokens.length) return false;
  const domain = u.hostname.toLowerCase().replace(/^www\./, "").replace(/[^a-z0-9]/g, "");
  const joined = tokens.join("");
  const inDomain = domain.includes(joined) || tokens.some((t) => t.length >= 4 && domain.includes(t));
  if (inDomain) return false;
  const path = decodeURIComponent(u.pathname).toLowerCase().replace(/[^a-z0-9]/g, "");
  return path.length > 0 && (path.includes(joined) || tokens.filter((t) => t.length >= 4).some((t) => path.includes(t)));
}

const STOPWORDS = new Set(["the", "and", "of", "ltd", "limited", "nig", "nigeria", "enterprise", "enterprises", "co", "company", "services", "restaurant", "restaurants", "&"]);
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
const nameTokens = (name: string) => norm(name).split(" ").filter((t) => t.length > 2 && !STOPWORDS.has(t));

/**
 * yes      = phone number or full name found
 * unknown  = part of the name found, or too little text to judge
 * no       = a real page with no trace of the business
 */
export function matchBusiness(text: string, business: { name: string; phone: string | null }): VerifyResult["belongsToBusiness"] {
  const page = norm(text);
  const digits = text.replace(/\D/g, "");
  const phone = (business.phone ?? "").replace(/\D/g, "");
  // Compare the last 9-10 digits so +234 803... and 0803... both match.
  if (phone.length >= 9 && digits.includes(phone.slice(-9))) return "yes";
  const name = norm(business.name);
  if (name && ` ${page} `.includes(` ${name} `)) return "yes";
  if (name.replace(/ /g, "").length >= 6 && page.replace(/ /g, "").includes(name.replace(/ /g, ""))) return "yes";
  const tokens = nameTokens(business.name);
  const hits = tokens.filter((t) => ` ${page} `.includes(` ${t} `)).length;
  if (hits > 0) return "unknown";
  return page.length >= 200 ? "no" : "unknown";
}


/* ---------------- the tool ---------------- */

export function createVerifyWebsite(deps: VerifyDeps = defaultDeps, options: VerifyOptions = {}) {

  return async function verify_website({ businessId, url }: { businessId: string; url: string }, ctx: ToolContext): Promise<VerifyResult> {
    const { business } = ctx.memory.get(businessId);
    const unreachable = (status: number | null): VerifyResult => ({ url, reachable: false, httpStatus: status, finalUrl: null, https: false, parked: false, belongsToBusiness: "unknown", thirdPartyPage: false });

    // Try as given; if https fails at the connection level, try plain http (many small sites have no SSL).
    const attempts = [url];
    if (url.startsWith("https://")) attempts.push(url.replace(/^https:/, "http:"));

    let lastErr: unknown = null;
    for (const attempt of attempts) {
      try {
        const r = await safeFetch(attempt, deps, options, ctx.signal);
        const finalHost = new URL(r.finalUrl).hostname.replace(/^www\./, "");
        const https = r.finalUrl.startsWith("https://");
        // Bot protection (e.g. Cloudflare) means a site exists, but we can't read it.
        const thirdParty = isKnownThirdParty(finalHost) || looksLikeListingPage(r.finalUrl, business.name);
        if (r.status === 401 || r.status === 403 || r.status === 429) {
          return { url, reachable: true, httpStatus: r.status, finalUrl: r.finalUrl, https, parked: false, belongsToBusiness: thirdParty ? "no" : "unknown", thirdPartyPage: thirdParty };
        }
        if (r.status >= 400) return unreachable(r.status);
        const { text } = pageText(r.html);
        const parked = !thirdParty && looksParked(text, finalHost);
        // A listing ABOUT the business is still not their website, however well it matches.
        const belongs = thirdParty ? "no" : parked ? "unknown" : matchBusiness(text, business);
        return { url, reachable: true, httpStatus: r.status, finalUrl: r.finalUrl, https, parked, belongsToBusiness: belongs, thirdPartyPage: thirdParty };
      } catch (err) {
        if (err instanceof Blocked) throw new ToolError(err.message, false);
        if (err instanceof NotFound) return unreachable(null);
        if (err instanceof ToolError) throw err;
        lastErr = err;
        if (ctx.signal.aborted) throw new ToolError("Cancelled", false);
        // Only fall back to http for connection/TLS problems, not timeouts.
        if (isTimeout(err)) break;
      }
    }
    if (isTimeout(lastErr)) throw new ToolError(`Timed out loading ${url}`, true);
    if (isDefinitiveNetworkError(lastErr)) return unreachable(null);
    throw new ToolError(`Could not load ${url}: ${(lastErr as Error)?.message ?? lastErr}`, true);
  };
}
