import type { Business, WebsiteAudit } from "@/types";

/**
 * Rule-based opportunity factors and recommendations derived ONLY from verified
 * fields on the business record. No invented facts. When the AI agent provides
 * its own analysis, render that instead and label it as AI-generated.
 */
export function opportunityFactors(b: Business, audit: WebsiteAudit | null) {
  const social = b.socials.reduce((a, s) => a + (s.followers ?? 0), 0);
  return [
    {
      label: "Website gap",
      value: b.website.status === "no_website" ? 95 : b.website.status === "needs_improvement" ? Math.max(40, 100 - (audit?.overallScore ?? 50)) : b.website.status === "needs_verification" ? 55 : 15,
      note: b.website.status === "no_website" ? "No site found across all sources" : audit ? `Current site scores ${audit.overallScore}/100` : "Website status unverified",
    },
    {
      label: "Reputation",
      value: b.googleRating ? Math.round(((b.googleRating - 3) / 2) * 100) : 30,
      note: b.googleRating ? `${b.googleRating}★ from ${b.reviewCount} Google reviews` : "No rating available",
    },
    {
      label: "Demand signal",
      value: Math.min(100, Math.round(((b.reviewCount ?? 0) / 600) * 100)),
      note: `${b.reviewCount ?? 0} reviews indicate customer volume`,
    },
    {
      label: "Social audience",
      value: Math.min(100, Math.round((social / 15000) * 100)),
      note: b.socials.length ? `${new Intl.NumberFormat("en", { notation: "compact" }).format(social)} followers across ${b.socials.length} profiles` : "No social profiles found",
    },
  ];
}

export function recommendations(b: Business, audit: WebsiteAudit | null): { title: string; body: string }[] {
  const recs: { title: string; body: string }[] = [];
  if (b.website.status === "no_website") {
    recs.push({ title: "Pitch a first website", body: `Lead with the fact that ${b.name} has no site while customers search on mobile. Offer a fast one-page site with click-to-call, WhatsApp and directions.` });
  }
  if (b.website.status === "needs_verification") {
    recs.push({ title: "Verify before pitching", body: `Evidence is inconclusive. Check ${b.website.alternativeDomains.join(" / ") || "the candidate domains"} manually before claiming there is no website.` });
  }
  if (audit) {
    const weak = [...audit.categories].filter((c) => c.score != null).sort((x, y) => (x.score ?? 0) - (y.score ?? 0)).slice(0, 2);
    weak.forEach((c) => recs.push({ title: `Fix ${c.label.toLowerCase()} (${c.score}/100)`, body: c.findings.find((f) => f.severity !== "pass")?.recommendation ?? `Prioritise ${c.label.toLowerCase()} improvements.` }));
  }
  if (b.googleRating && b.googleRating >= 4.3) recs.push({ title: "Use their reviews", body: `A ${b.googleRating}★ rating is a selling point — propose a reviews section on the site to convert searchers.` });
  if (!b.socials.some((s) => s.network === "instagram")) recs.push({ title: "Bundle social setup", body: "No Instagram presence found. Offer profile setup alongside the website for a stronger package." });
  return recs.slice(0, 4);
}

export function bestChannel(b: Business) {
  if (b.phone) return { channel: "WhatsApp", reason: "Phone number verified; small businesses in this market respond fastest on WhatsApp." };
  if (b.email) return { channel: "Email", reason: "Email found on their site; no verified phone number." };
  return { channel: "In person / social DM", reason: "No direct contact verified — use social profiles or visit." };
}
