import type { Business, WebsiteAudit } from "@/types";

/**
 * Opportunity scoring model (proposed contract — see docs/INTEGRATION.md).
 * Pure function of verified research + measured audit data, so the "Why this
 * lead" panel can show every point and where its fact came from. The backend
 * should return the same breakdown with its score.
 */
export interface ScoreFactor {
  key: "no_website" | "unverified" | "slow_site" | "no_ssl" | "poor_mobile" | "weak_seo" | "no_socials" | "reputation";
  label: string;
  /** maximum points this factor can add */
  weight: number;
  /** points it added for this business (0 when it doesn't apply) */
  points: number;
  applies: boolean;
  /** the fact behind it, in plain words */
  fact: string;
  source: string;
  origin: "measured" | "research" | "ai";
  /** when the underlying fact was last checked (ISO), if known */
  checkedAt: string | null;
}

export const FACTOR_WEIGHTS = { no_website: 55, unverified: 25, slow_site: 15, no_ssl: 15, poor_mobile: 15, weak_seo: 10, no_socials: 10, reputation: 20 } as const;

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
/** Graded factors scale with severity so leads don't tie on the same total. */
const graded = (weight: number, severity: number) => Math.round(weight * clamp01(severity));

export function scoreBreakdown(b: Business, audit: WebsiteAudit | null): { total: number; factors: ScoreFactor[] } {
  const W = FACTOR_WEIGHTS;
  const latestEvidence = b.website.evidence.map((e) => e.checkedAt).sort().at(-1) ?? null;
  const researchAt = b.website.verifiedAt ?? latestEvidence ?? b.lastInvestigatedAt;
  const auditAt = audit?.createdAt ?? null;
  const metric = (needle: string) => audit?.metrics.find((m) => m.label.toLowerCase().includes(needle));
  const cat = (key: string) => audit?.categories.find((c) => c.key === key);
  const sources = b.website.evidence.map((e) => e.source);
  const hasSite = Boolean(b.website.url);
  const f: Omit<ScoreFactor, "checkedAt">[] = [];

  const none = b.website.status === "no_website";
  f.push({
    key: "no_website", label: "No website", weight: W.no_website, points: none ? W.no_website : 0, applies: none,
    fact: none ? `No site found; ${sources.length} sources agree` : hasSite ? `Has a website (${b.website.url?.replace(/^https?:\/\//, "")})` : "Not confirmed either way",
    source: sources.join(", ") || "Website verification", origin: "research",
  });
  const unverified = b.website.status === "needs_verification";
  f.push({
    key: "unverified", label: "Website unverified", weight: W.unverified, points: unverified ? W.unverified : 0, applies: unverified,
    fact: unverified ? "Sources disagree, so it may be reachable another way" : "Status confirmed", source: "Website verification", origin: "research",
  });

  const lcp = metric("contentful");
  const lcpSec = lcp ? parseFloat(lcp.value) : 0;
  const slow = Boolean(lcp && !lcp.ok);
  f.push({
    key: "slow_site", label: "Slow site", weight: W.slow_site, points: slow ? Math.max(5, graded(W.slow_site, (lcpSec - 2.5) / 3)) : 0, applies: slow,
    fact: lcp ? `Largest Contentful Paint ${lcp.value} (target ${lcp.target})` : "No site to measure", source: "Audit · performance (measured)", origin: "measured",
  });
  const tls = metric("https");
  const noSsl = Boolean(tls && !tls.ok);
  f.push({
    key: "no_ssl", label: "No valid SSL", weight: W.no_ssl, points: noSsl ? W.no_ssl : 0, applies: noSsl,
    fact: tls ? `HTTPS / TLS: ${tls.value}` : "No site to check", source: "Audit · TLS check (measured)", origin: "measured",
  });
  const viewport = metric("viewport");
  const mobile = cat("mobile");
  const noViewport = Boolean(viewport && !viewport.ok);
  const poorMobile = noViewport || (mobile?.score != null && mobile.score < 60);
  f.push({
    key: "poor_mobile", label: "Poor mobile experience", weight: W.poor_mobile,
    points: poorMobile ? (noViewport ? W.poor_mobile : Math.max(4, graded(W.poor_mobile, 1 - (mobile?.score ?? 0) / 100))) : 0, applies: poorMobile,
    fact: mobile?.score != null ? `Mobile ${mobile.score}/100${viewport && !viewport.ok ? ", viewport tag missing" : ""}` : "No site to check", source: "Audit · mobile (measured)", origin: "measured",
  });
  const seo = cat("seo");
  const weakSeo = seo?.score != null && seo.score < 60;
  f.push({
    key: "weak_seo", label: "Weak SEO", weight: W.weak_seo, points: weakSeo ? Math.max(3, graded(W.weak_seo, 1 - (seo?.score ?? 0) / 100)) : 0, applies: weakSeo,
    fact: seo?.score != null ? `SEO ${seo.score}/100` : "No site to check", source: `Audit · SEO (${seo?.origin === "ai" ? "AI-assessed" : "measured"})`, origin: seo?.origin === "ai" ? "ai" : "measured",
  });
  const noSocials = b.socials.length === 0;
  f.push({
    key: "no_socials", label: "No social profiles", weight: W.no_socials, points: noSocials ? W.no_socials : 0, applies: noSocials,
    fact: noSocials ? "No Facebook, Instagram or other profiles found" : `${b.socials.length} profile${b.socials.length > 1 ? "s" : ""} found (${b.socials.map((s) => s.network).join(", ")})`,
    source: "Social profile search", origin: "research",
  });
  // Busy, well-reviewed businesses have more to gain and are more likely to pay.
  const demand = clamp01((b.reviewCount ?? 0) / 300) * clamp01(((b.googleRating ?? 0) - 3.5) / 1.5);
  const repPoints = graded(W.reputation, demand);
  f.push({
    key: "reputation", label: "Established, well-reviewed", weight: W.reputation, points: repPoints, applies: repPoints > 0,
    fact: b.googleRating ? `${b.googleRating}★ from ${b.reviewCount} reviews` : "No Google rating", source: "Google Business Profile", origin: "research",
  });

  const factors: ScoreFactor[] = f.map((x) => ({ ...x, checkedAt: x.origin === "research" ? researchAt : auditAt }));
  return { total: Math.min(100, factors.reduce((a, x) => a + x.points, 0)), factors };
}
