"use client";
import Link from "next/link";
import { api } from "@/lib/api";
import { useQuery } from "@/hooks/use-query";
import { Card, CardHeader } from "@/components/ui/card";
import { SkeletonRows } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { cn, fmtDate } from "@/lib/utils";

/** Plan usage: research runs used vs. limit, plus discoveries and audits. */
export function UsagePanel() {
  const acc = useQuery("account", () => api.getAccount());
  return (
    <Card data-reveal>
      <CardHeader
        title="Usage this month"
        description={acc.data ? `${acc.data.plan.name} plan · resets ${fmtDate(acc.data.plan.renewsAt, { day: "numeric", month: "short" })}` : "Plan limits"}
        action={<Link href="/settings#usage" className="inline-flex min-h-9 items-center text-[13px] text-muted hover:text-fg">Manage plan</Link>}
      />
      <div className="space-y-5 p-5">
        {acc.error ? <ErrorState error={acc.error} onRetry={acc.refetch} /> : !acc.data ? <SkeletonRows rows={3} /> : (
          acc.data.usage.map((u) => {
            const pct = Math.min(100, Math.round((u.used / u.limit) * 100));
            const label = u.key === "research_credits" ? "Research runs" : u.label;
            return (
              <div key={u.key}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-muted">{label}</span>
                  <span className="tabular"><span className="font-medium">{u.used.toLocaleString("en")}</span><span className="text-subtle"> / {u.limit.toLocaleString("en")}</span></span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-fg/[0.07]" role="meter" aria-label={`${label} used`} aria-valuemin={0} aria-valuemax={u.limit} aria-valuenow={u.used}>
                  <div className={cn("h-full rounded-full", pct >= 90 ? "bg-danger" : pct >= 75 ? "bg-warn" : "bg-accent")} style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1 text-xs text-subtle">{u.limit - u.used} left{pct >= 90 ? " — close to the limit" : ""}</p>
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
