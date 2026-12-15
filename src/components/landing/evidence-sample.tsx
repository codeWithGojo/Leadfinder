import { CheckCircle2, CircleDashed, AtSign, FileSearch, Globe2, MapPin } from "lucide-react";
import { SampleTag } from "@/components/ui/sample-tag";
import { cn } from "@/lib/utils";

/**
 * Static, clearly labelled sample of what a lead's evidence trail looks like:
 * every claim names the source that supports it and when it was checked.
 * Uses the same factor names and weights as lib/scoring.ts.
 */
const CHECKS = [
  { icon: MapPin, source: "Google Business Profile", result: "No website field", checked: "2 days ago", ok: true },
  { icon: Globe2, source: "Domain search (.com, .co.ke)", result: "No matching domain", checked: "2 days ago", ok: true },
  { icon: AtSign, source: "Linked socials", result: "Instagram only, no site in bio", checked: "2 days ago", ok: true },
  { icon: FileSearch, source: "Web search (top 20 results)", result: "Directory listings only", checked: "2 days ago", ok: true },
];

const FACTORS = [
  { label: "No website", detail: "All 4 sources agree", points: 55 },
  { label: "Established, well-reviewed", detail: "4.6★ from 212 reviews", points: 13 },
  { label: "No socials linked to a site", detail: "Instagram profile has no link", points: 10 },
];

export function EvidenceSample() {
  const total = FACTORS.reduce((s, f) => s + f.points, 0);
  return (
    <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
      <div className="surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-subtle">Website status</p>
            <p className="mt-1 text-lg font-semibold">No website found</p>
            <p className="text-sm text-muted">Saffron Kitchen · Restaurant · Nairobi</p>
          </div>
          <SampleTag />
        </div>
        <ol className="mt-5 divide-y divide-line border-y border-line" aria-label="Checks performed">
          {CHECKS.map((c) => (
            <li key={c.source} className="flex items-start gap-3 py-3">
              <c.icon className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{c.source}</p>
                <p className="text-sm text-muted">{c.result}</p>
              </div>
              <div className="shrink-0 text-right">
                <span className={cn("inline-flex items-center gap-1 text-xs", c.ok ? "text-success" : "text-warn")}>
                  {c.ok ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : <CircleDashed className="h-3.5 w-3.5" aria-hidden />}
                  {c.ok ? "Agrees" : "Unclear"}
                </span>
                <p className="mt-0.5 text-[11px] text-subtle">Checked {c.checked}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs leading-relaxed text-subtle">
          A business is only marked “No website” when every source agrees. If they disagree, it stays “Needs verification”.
        </p>
      </div>

      <div className="surface flex flex-col p-5 sm:p-6">
        <p className="text-xs uppercase tracking-[0.14em] text-subtle">Opportunity score</p>
        <p className="mt-1 flex items-baseline gap-1">
          <span className="tabular text-4xl font-semibold text-brand">{total}</span>
          <span className="text-sm text-subtle">/100</span>
        </p>
        <ul className="mt-5 space-y-3" aria-label="Score factors">
          {FACTORS.map((f) => (
            <li key={f.label} className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">{f.label}</p>
                <p className="text-xs text-muted">{f.detail}</p>
              </div>
              <span className="tabular shrink-0 text-sm font-medium text-brand">+{f.points}</span>
            </li>
          ))}
        </ul>
        <p className="mt-auto pt-5 text-xs leading-relaxed text-subtle">
          Every point comes from a fact above. Open “Why this lead” on any business in the demo to see the full breakdown.
        </p>
      </div>
    </div>
  );
}
