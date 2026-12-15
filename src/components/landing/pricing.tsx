"use client";
import Link from "next/link";
import { Check } from "lucide-react";
import { useState } from "react";
import { CURRENCY, PRICING_ANNOUNCED, TIERS, YEARLY_DISCOUNT_LABEL, priceFor, type BillingCycle } from "@/config/pricing";
import { cn } from "@/lib/utils";

export function Pricing() {
  return PRICING_ANNOUNCED ? <PricingTable /> : <EarlyAccess />;
}

/** Shown until real prices exist: says so plainly instead of inventing numbers. */
function EarlyAccess() {
  return (
    <div className="surface mx-auto max-w-3xl p-6 text-center sm:p-10">
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">Early access</p>
      <h3 className="mt-3 text-balance text-2xl font-semibold tracking-[-0.02em]">Pricing hasn&apos;t been announced yet</h3>
      <p className="mx-auto mt-3 max-w-xl text-pretty text-[15px] leading-relaxed text-muted">
        LocalLead is still being built. The demo is free, needs no sign-up, and shows the full workflow with sample data.
        If you&apos;d like to hear when plans launch, get in touch.
      </p>
      <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
        <Link href="/demo" prefetch={false} className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-medium text-accent-fg [box-shadow:var(--shadow-accent)] transition-colors duration-150 hover:bg-accent-hover">
          Open the demo
        </Link>
        <Link href="/contact" className="inline-flex h-11 items-center justify-center rounded-xl border border-line-strong px-5 text-sm transition-colors duration-150 hover:bg-fg/[0.04]">
          Contact us
        </Link>
      </div>
    </div>
  );
}

function PricingTable() {
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  return (
    <div>
      <div className="flex justify-center">
        <div role="radiogroup" aria-label="Billing cycle" className="inline-flex rounded-full border border-line bg-fg/[0.03] p-1">
          {(["monthly", "yearly"] as const).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={cycle === c}
              onClick={() => setCycle(c)}
              className={cn("min-h-11 rounded-full px-4 text-sm font-medium transition-colors duration-150", cycle === c ? "bg-elev-2 text-fg shadow-card" : "text-muted hover:text-fg")}
            >
              {c === "monthly" ? "Monthly" : "Yearly"}
              {c === "yearly" && <span className="ml-2 rounded-full bg-brand/12 px-2 py-0.5 text-[11px] text-brand">{YEARLY_DISCOUNT_LABEL}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        {TIERS.map((t) => {
          const price = priceFor(t, cycle);
          return (
            <div key={t.id} data-reveal className={cn("surface relative flex flex-col p-6", t.highlighted && "border-brand/40 shadow-glow")}>
              {t.highlighted && <span className="absolute -top-3 left-6 rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-fg">Most popular</span>}
              <h3 className="text-lg font-semibold">{t.name}</h3>
              <p className="mt-1 text-sm text-muted">{t.blurb}</p>
              <p className="mt-6 flex items-baseline gap-1">
                <span className="tabular text-4xl font-semibold tracking-tight">{CURRENCY}{price}</span>
                <span className="text-sm text-muted">/ month</span>
              </p>
              <p className="mt-1 h-5 text-xs text-subtle">{price === 0 ? "Free forever" : cycle === "yearly" ? `Billed ${CURRENCY}${price * 12} yearly` : "Billed monthly"}</p>
              <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                {t.features.map((f) => (
                  <li key={f} className="flex gap-2.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden /><span className="text-muted">{f}</span></li>
                ))}
              </ul>
              <Link
                href={t.cta.href}
                className={cn(
                  "mt-8 inline-flex h-11 items-center justify-center rounded-xl text-sm font-medium transition-[background-color,transform] duration-150 active:scale-[0.98]",
                  t.highlighted ? "bg-accent text-accent-fg [box-shadow:var(--shadow-accent)] hover:bg-accent-hover" : "border border-line-strong hover:bg-fg/[0.04]",
                )}
              >
                {t.cta.label}
              </Link>
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-center text-xs text-subtle">Placeholder pricing. Prices in USD; local taxes may apply.</p>
    </div>
  );
}
