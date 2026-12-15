/**
 * Pricing. Nothing below is shown publicly until PRICING_ANNOUNCED is true:
 * the numbers are drafts, and showing invented prices would mislead visitors.
 * When plans are final, edit TIERS and flip the flag — the landing page,
 * billing toggle and JSON-LD offers all read from this file.
 */
export const PRICING_ANNOUNCED = false;

export type BillingCycle = "monthly" | "yearly";

export interface Tier {
  id: "free" | "pro" | "agency";
  name: string;
  blurb: string;
  /** price per month in USD; yearly is billed as 12 × yearlyMonthly */
  monthly: number;
  yearlyMonthly: number;
  runsPerMonth: number | "unlimited";
  features: string[];
  cta: { label: string; href: string };
  highlighted?: boolean;
}

export const CURRENCY = "$";
export const YEARLY_DISCOUNT_LABEL = "2 months free";

export const TIERS: Tier[] = [
  {
    id: "free",
    name: "Free",
    blurb: "Try it on your own city.",
    monthly: 0,
    yearlyMonthly: 0,
    runsPerMonth: 3,
    features: ["3 research runs a month", "Up to 25 businesses per run", "Website verification with evidence", "Basic audits", "WhatsApp and email drafts"],
    cta: { label: "Start free", href: "/login" },
  },
  {
    id: "pro",
    name: "Pro",
    blurb: "For freelancers prospecting every week.",
    monthly: 29,
    yearlyMonthly: 24,
    runsPerMonth: 40,
    features: ["40 research runs a month", "Up to 200 businesses per run", "Full measured audits", "CSV and Google Sheets export", "Pitch templates by service", "CRM with follow-up reminders"],
    cta: { label: "Start Pro trial", href: "/login" },
    highlighted: true,
  },
  {
    id: "agency",
    name: "Agency",
    blurb: "For teams sharing one pipeline.",
    monthly: 99,
    yearlyMonthly: 82,
    runsPerMonth: "unlimited",
    features: ["Unlimited research runs", "5 team seats included", "Shared pipeline and templates", "Admin audit log", "Priority research queue", "Priority support"],
    cta: { label: "Talk to us", href: "/contact" },
  },
];

export const priceFor = (t: Tier, cycle: BillingCycle) => (cycle === "monthly" ? t.monthly : t.yearlyMonthly);
