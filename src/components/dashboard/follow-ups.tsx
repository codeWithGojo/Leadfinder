"use client";
import Link from "next/link";
import { CalendarCheck, Check } from "lucide-react";
import { useMemo } from "react";
import { api } from "@/lib/api";
import { useQuery } from "@/hooks/use-query";
import type { SavedLead } from "@/types";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { LeadStatusBadge } from "@/components/business/badges";

/** Today's follow-ups (and anything overdue) from the CRM, open deals only. */
export function FollowUpsDue({ leads, error, onRetry, onChange }: { leads?: SavedLead[]; error: Error | null; onRetry: () => void; onChange: () => void }) {
  const toast = useToast();
  // Leads only exist after a client fetch, so the clock is never read during prerender.
  const { due, endOfToday } = useMemo(() => {
    if (!leads) return { due: [] as SavedLead[], endOfToday: 0 };
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    const end = d.getTime();
    return {
      endOfToday: end,
      due: leads
        .filter((l) => l.followUpAt && new Date(l.followUpAt).getTime() <= end && l.status !== "won" && l.status !== "lost")
        .sort((a, b) => a.followUpAt!.localeCompare(b.followUpAt!)),
    };
  }, [leads]);
  const ids = due.map((l) => l.businessId).join(",");
  const names = useQuery(ids ? `fu-names:${ids}` : null, async () => {
    const list = await Promise.all(due.map((l) => api.getBusiness(l.businessId)));
    return Object.fromEntries(list.filter(Boolean).map((b) => [b!.id, b!]));
  });

  const done = async (l: SavedLead) => {
    await api.updateLead(l.id, { followUpAt: null });
    onChange();
    toast("success", "Follow-up done", undefined, {
      label: "Undo",
      onClick: async () => {
        await api.updateLead(l.id, { followUpAt: l.followUpAt });
        onChange();
      },
    });
  };

  return (
    <Card data-reveal>
      <CardHeader
        title={<span className="flex items-center gap-2">Follow-ups due {due.length > 0 && <Badge tone="warn">{due.length}</Badge>}</span>}
        description="Today and overdue, open leads only"
        action={<Link href="/crm" className="inline-flex min-h-9 items-center text-[13px] text-muted hover:text-fg">Open pipeline</Link>}
      />
      <div className="p-3">
        {error ? <ErrorState error={error} onRetry={onRetry} /> : !leads ? <SkeletonRows rows={3} className="p-2" /> : due.length === 0 ? (
          <EmptyState icon={<CalendarCheck />} title="Nothing due today" body="Set a follow-up date on any saved lead and it shows up here." className="py-8" />
        ) : (
          <ul>
            {due.slice(0, 6).map((l) => {
              const overdue = new Date(l.followUpAt!).getTime() < endOfToday - 86_400_000;
              const b = names.data?.[l.businessId];
              return (
                <li key={l.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{b?.name ?? <span className="skeleton inline-block h-4 w-32" />}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-subtle">
                      <LeadStatusBadge status={l.status} />
                      <span className={overdue ? "text-danger" : "text-warn"}>{overdue ? "Overdue" : "Due today"}</span>
                      {b?.phone && <span>{b.phone}</span>}
                    </p>
                  </div>
                  <button type="button" onClick={() => void done(l)} aria-label={`Mark follow-up with ${b?.name ?? "lead"} as done`} className="grid h-10 w-10 place-items-center rounded-lg border border-line text-muted transition-colors duration-150 hover:border-brand/40 hover:text-brand">
                    <Check className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
