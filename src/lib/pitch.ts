import type { Business, PitchTemplate, PitchTone, WebsiteAudit } from "@/types";

/**
 * Builds placeholder values from verified data only, plus the list of facts
 * used, so every draft can show what it is based on. Pure: no I/O.
 */
export function pitchVariables(b: Business, audit: WebsiteAudit | null, tone: PitchTone, yourName = "[Your name]") {
  const basedOn: string[] = [];
  let finding: string;
  if (b.website.status === "no_website") {
    finding = `I couldn't find a website for ${b.name} after checking ${b.website.sourcesInvestigated.length} sources (listings, domain search and socials).`;
    basedOn.push(`No website found across ${b.website.sourcesInvestigated.length} sources`);
  } else if (audit && audit.overallScore != null) {
    const worst = [...audit.categories].filter((c) => c.score != null).sort((x, y) => (x.score ?? 0) - (y.score ?? 0))[0];
    finding = `Your site scores ${audit.overallScore}/100 in my check, and ${worst.label.toLowerCase()} is the weakest area at ${worst.score}/100.`;
    basedOn.push(`Audit overall ${audit.overallScore}/100`, `${worst.label}: ${worst.score}/100`);
  } else if (b.website.status === "needs_verification") {
    finding = `I wasn't able to confirm whether ${b.name} has a working website.`;
    basedOn.push("Website status unverified");
  } else {
    finding = `I was looking at how ${b.name} shows up online in ${b.city}.`;
  }
  const rating_line = b.googleRating && b.reviewCount ? ` You have a ${b.googleRating}★ rating from ${b.reviewCount} Google reviews, which is a strong start.` : "";
  if (rating_line) basedOn.push(`Google rating ${b.googleRating} (${b.reviewCount} reviews)`);
  basedOn.push(`${b.category} in ${b.city}`);

  const greeting = tone === "formal" ? "Good day," : tone === "direct" ? "Hi," : "Hi there,";
  const sign_off = tone === "formal" ? "Kind regards," : tone === "direct" ? "Thanks," : "Best,";
  return {
    vars: { greeting, business: b.name, city: b.city, category: b.category.toLowerCase(), finding, rating_line, your_name: yourName, sign_off },
    basedOn,
  };
}

export function fill(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k: string) => (k in vars ? vars[k] : m)).replace(/\n{3,}/g, "\n\n").trim();
}

export function renderTemplate(t: PitchTemplate, vars: Record<string, string>) {
  return { subject: fill(t.subject, vars), whatsapp: fill(t.whatsapp, vars), email: fill(t.email, vars), sms: fill(t.sms, vars) };
}

/** wa.me only accepts digits in international format. */
export function waLink(phone: string | null, text: string): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function smsLink(phone: string | null, text: string): string {
  return `sms:${(phone ?? "").replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(text)}`;
}
