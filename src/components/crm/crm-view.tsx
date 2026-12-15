"use client";
import { markOnboarding } from "@/lib/onboarding";
import { motion } from "motion/react";
import { useMemo, useState, useEffect } from "react";
import { CalendarClock, KanbanSquare, List, Search, Users } from "lucide-react";
import { api } from "@/lib/api";
import { useQuery } from "@/hooks/use-query";
import type { Business, LeadPriority, LeadStatus, SavedLead } from "@/types";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { Tabs } from "@/components/ui/tabs";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { ScoreBar } from "@/components/ui/progress";
import { useToast } from "@/components/ui/toast";
import { Spotlight } from "@/components/motion/spotlight";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { LEAD_STATUS, LeadStatusBadge, PriorityBadge } from "@/components/business/badges";
import { LeadDrawer } from "./lead-drawer";
import { cn, fmtDate } from "@/lib/utils";

const ORDER = Object.keys(LEAD_STATUS) as LeadStatus[];

export function CrmView() {
  useEffect(() => markOnboarding("pipeline"), []);
  const toast = useToast();
  const leads = useQuery("saved", () => api.listSavedLeads());
  const ids = (leads.data ?? []).map((l) => l.businessId).join(",");
  const businesses = useQuery(leads.data ? `crm-biz:${ids}` : null, async () => {
    const list = await Promise.all((leads.data ?? []).map((l) => api.getBusiness(l.businessId)));
    return new Map(list.filter(Boolean).map((b) => [b!.id, b!] as const));
  });
  const [view, setView] = useState<"board" | "table">("board");
  const [q, setQ] = useState("");
  const [priority, setPriority] = useState<LeadPriority | "">("");
  const [status, setStatus] = useState<LeadStatus | "">("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<LeadStatus | null>(null);
  const [now] = useState(() => Date.now());

  const biz = businesses.data;
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (leads.data ?? []).filter((l) => {
      const b = biz?.get(l.businessId);
      return (!term || `${b?.name} ${b?.city} ${b?.category}`.toLowerCase().includes(term)) && (!priority || l.priority === priority) && (!status || l.status === status);
    });
  }, [leads.data, biz, q, priority, status]);

  const replace = (l: SavedLead) => leads.setData((d) => d?.map((x) => (x.id === l.id ? l : x)));
  const move = async (id: string, to: LeadStatus) => {
    const l = leads.data?.find((x) => x.id === id);
    if (!l || l.status === to) return;
    replace({ ...l, status: to });
    try {
      await api.updateLead(id, { status: to });
      toast("success", `Moved to ${LEAD_STATUS[to].label}`, biz?.get(l.businessId)?.name, {
        label: "Undo",
        onClick: async () => {
          replace(l);
          await api.updateLead(id, { status: l.status });
        },
      });
    } catch (e) {
      replace(l);
      toast("error", "Could not move lead", e instanceof Error ? e.message : undefined);
    }
  };

  const open = leads.data?.find((l) => l.id === openId) ?? null;
  const dueSoon = (leads.data ?? []).filter((l) => l.followUpAt && new Date(l.followUpAt).getTime() - now < 3 * 86_400_000).length;

  return (
    <div className="mx-auto max-w-[1600px]">
      <PageHeader title="Saved leads" description="Track prospects from first contact to signed client." />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Total leads", leads.data?.length ?? 0, "text-fg"],
          ["Replied", leads.data?.filter((l) => l.status === "replied").length ?? 0, "text-warn"],
          ["Follow-ups due", dueSoon, "text-warn"],
          ["Won", leads.data?.filter((l) => l.status === "won").length ?? 0, "text-brand"],
        ].map(([k, v, c]) => (
          <Spotlight key={k as string} className="surface p-4">
            <p className="text-xs text-muted">{k}</p>
            <AnimatedNumber value={v as number} className={cn("mt-1 block text-2xl font-semibold", c as string)} />
          </Spotlight>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="md:w-72"><Input icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search leads" aria-label="Search leads" /></div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Select aria-label="Filter by priority" value={priority} onChange={(e) => setPriority(e.target.value as LeadPriority | "")} className="w-full sm:w-36">
            <option value="">All priorities</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
          </Select>
          <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as LeadStatus | "")} className="w-full sm:w-40">
            <option value="">All statuses</option>{ORDER.map((s) => <option key={s} value={s}>{LEAD_STATUS[s].label}</option>)}
          </Select>
        </div>
        <Tabs className="md:ml-auto" value={view} onChange={setView} items={[{ value: "board", label: "Board" }, { value: "table", label: "Table" }]} />
      </div>

      {leads.error ? <Card><ErrorState error={leads.error} onRetry={leads.refetch} /></Card> : !leads.data || !biz ? <Card className="p-6"><SkeletonRows rows={6} /></Card> : leads.data.length === 0 ? (
        <Card><EmptyState icon={<Users />} title="No saved leads yet" body="Save businesses from the directory or a business profile to start tracking them here." /></Card>
      ) : view === "board" ? (
        <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
          <div className="grid min-w-[1100px] grid-cols-6 gap-3">
            {ORDER.map((s) => {
              const col = filtered.filter((l) => l.status === s);
              return (
                <div
                  key={s}
                  onDragOver={(e) => { e.preventDefault(); setOver(s); }}
                  onDragLeave={() => setOver((o) => (o === s ? null : o))}
                  onDrop={() => { if (dragId) void move(dragId, s); setDragId(null); setOver(null); }}
                  className={cn("flex min-h-[420px] flex-col rounded-[14px] border border-line bg-surface/50 p-2 transition-colors", over === s && "border-brand/40 bg-brand/[0.04]")}
                >
                  <div className="flex items-center justify-between px-2 pb-2 pt-1">
                    <LeadStatusBadge status={s} />
                    <span className="tabular text-xs text-subtle">{col.length}</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {col.map((l) => <LeadCard key={l.id} lead={l} b={biz.get(l.businessId)} onOpen={() => setOpenId(l.id)} onDragStart={() => setDragId(l.id)} dragging={dragId === l.id} />)}
                    {col.length === 0 && <p className="px-2 py-6 text-center text-xs text-subtle">Drop leads here</p>}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-subtle"><KanbanSquare className="h-3.5 w-3.5" /> Drag cards between columns, or open a lead to change its status with the keyboard.</p>
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead><tr className="border-b border-line text-left text-xs text-subtle">
              <th className="px-4 py-3 font-medium">Business</th><th className="px-3 py-3 font-medium">Status</th><th className="px-3 py-3 font-medium">Priority</th><th className="px-3 py-3 font-medium">Opportunity</th><th className="px-3 py-3 font-medium">Follow-up</th><th className="px-3 py-3 font-medium">Activity</th>
            </tr></thead>
            <tbody>
              {filtered.map((l) => {
                const b = biz.get(l.businessId);
                return (
                  <tr key={l.id} onClick={() => setOpenId(l.id)} className="cursor-pointer border-b border-line/60 transition-colors last:border-0 hover:bg-fg/[0.02]">
                    <td className="px-4 py-3"><button className="text-left font-medium hover:text-brand" onClick={() => setOpenId(l.id)}>{b?.name}</button><p className="text-xs text-subtle">{b?.category} · {b?.city}</p></td>
                    <td className="px-3 py-3"><LeadStatusBadge status={l.status} /></td>
                    <td className="px-3 py-3"><PriorityBadge value={l.priority} /></td>
                    <td className="px-3 py-3"><ScoreBar score={b?.opportunityScore ?? null} /></td>
                    <td className="px-3 py-3 text-[13px] text-muted">{fmtDate(l.followUpAt)}</td>
                    <td className="tabular px-3 py-3 text-[13px] text-muted">{l.notes.length} notes · {l.outreach.length} touches</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && <EmptyState icon={<List />} title="No leads match" />}
        </Card>
      )}

      <LeadDrawer
        lead={open}
        business={open ? biz?.get(open.businessId) : undefined}
        onClose={() => setOpenId(null)}
        onChange={replace}
        onRemoved={(id) => { leads.setData((d) => d?.filter((l) => l.id !== id)); setOpenId(null); }}
      />
    </div>
  );
}

function LeadCard({ lead, b, onOpen, onDragStart, dragging }: { lead: SavedLead; b?: Business; onOpen: () => void; onDragStart: () => void; dragging: boolean }) {
  return (
    <motion.button
      layout
      layoutId={lead.id}
      draggable
      onDragStart={onDragStart}
      onClick={onOpen}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={cn("group rounded-xl border border-line bg-elev p-3 text-left  transition-[border-color,opacity] hover:border-line-strong", dragging && "opacity-40")}
    >
      <p className="truncate text-[13px] font-medium group-hover:text-brand">{b?.name ?? "…"}</p>
      <p className="truncate text-[11px] text-subtle">{b?.category} · {b?.city}</p>
      <div className="mt-2.5 flex items-center justify-between">
        <PriorityBadge value={lead.priority} />
        <ScoreBar score={b?.opportunityScore ?? null} className="[&>div]:w-10" />
      </div>
      {lead.followUpAt && <p className="mt-2 flex items-center gap-1 text-[11px] text-warn"><CalendarClock className="h-3 w-3" /> {fmtDate(lead.followUpAt, { day: "numeric", month: "short" })}</p>}
    </motion.button>
  );
}
