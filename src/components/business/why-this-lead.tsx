"use client";
import { useEffect } from "react";
import { markOnboarding } from "@/lib/onboarding";
import { Check, Minus } from "lucide-react";
import { api } from "@/lib/api";
import { useQuery } from "@/hooks/use-query";
import { scoreBreakdown } from "@/lib/scoring";
import type { Business } from "@/types";
import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/badge";
import { SkeletonRows } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { cn, fmtDate, timeAgo } from "@/lib/utils";

const ORIGIN = { measured: { label: "Measured", tone: "info" }, research: { label: "Research", tone: "neutral" }, ai: { label: "AI-assessed", tone: "violet" } } as const;

/** Explains an opportunity score: every factor, its weight, whether it applied, and the source of the fact. */
export function WhyThisLead({ business, onClose }: { business: Business | null; onClose: () => void }) {
  const b = business;
  const audit = useQuery(b?.website.url ? `audit:${b.id}` : null, () => api.getAudit(b!.id));
  const ready = b && (!b.website.url || audit.data !== undefined);
  const result = ready ? scoreBreakdown(b, audit.data ?? null) : null;
  useEffect(() => {
    if (b) markOnboarding("evidence");
  }, [b]);

  return (
    <Modal open={!!b} onClose={onClose} title={b ? `Why ${b.name}?` : "Why this lead"} description="Each factor adds points when it applies. Every fact shows where it came from." className="max-w-xl">
      {audit.error ? (
        <ErrorState error={audit.error} onRetry={audit.refetch} className="py-6" />
      ) : !result ? (
        <SkeletonRows rows={6} />
      ) : (
        <div>
          <div className="mb-4 flex items-center justify-between rounded-xl border border-line bg-fg/[0.02] px-4 py-3">
            <span className="text-sm text-muted">Opportunity score</span>
            <span className={cn("tabular text-2xl font-semibold", result.total >= 65 ? "text-brand" : "text-fg")}>{b?.opportunityScore ?? result.total}<span className="text-sm text-subtle">/100</span></span>
          </div>
          <ul className="divide-y divide-line">
            {result.factors.map((f) => (
              <li key={f.key} className="grid grid-cols-[auto_1fr_auto] gap-3 py-3">
                <span className={cn("mt-0.5 grid h-5 w-5 place-items-center rounded-full", f.applies ? "bg-brand/15 text-brand" : "bg-fg/[0.06] text-subtle")} aria-hidden>
                  {f.applies ? <Check className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                </span>
                <div className="min-w-0">
                  <p className={cn("text-sm font-medium", !f.applies && "text-muted")}>{f.label}</p>
                  <p className="mt-0.5 text-[13px] text-muted">{f.fact}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-subtle">
                    <Badge tone={ORIGIN[f.origin].tone} className="h-5 px-2 text-[10px]">{ORIGIN[f.origin].label}</Badge>
                    Source: {f.source}
                    {f.checkedAt && <span className="text-subtle">Checked <time dateTime={f.checkedAt} title={fmtDate(f.checkedAt)}>{timeAgo(f.checkedAt)}</time></span>}
                  </p>
                </div>
                <div className="text-right">
                  <p className={cn("tabular text-sm font-semibold", f.applies ? "text-brand" : "text-subtle")}>{f.applies ? `+${f.points}` : "0"}</p>
                  <p className="tabular text-[11px] text-subtle">of {f.weight}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-subtle">Score is capped at 100. Higher means a clearer reason to pitch, not a better business.</p>
        </div>
      )}
    </Modal>
  );
}
