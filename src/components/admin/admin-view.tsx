"use client";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { Activity, Lock, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import { api } from "@/lib/api";
import { useQuery } from "@/hooks/use-query";
import type { AdminAuditLogEntry } from "@/types";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs } from "@/components/ui/tabs";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { Reveal } from "@/components/motion/reveal";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Prism } from "@/components/motion/prism";
import { Spotlight } from "@/components/motion/spotlight";
import { cn, timeAgo } from "@/lib/utils";

const OUTCOME = {
  authorized: { tone: "lime", icon: ShieldCheck, label: "Authorized" },
  blocked: { tone: "danger", icon: ShieldX, label: "Blocked" },
  alert: { tone: "warn", icon: ShieldAlert, label: "Alert" },
} as const;

export function AdminView() {
  const q = useQuery("admin", () => api.getAdminOverview());
  const [tab, setTab] = useState<"summary" | "log" | "agents">("summary");
  const [outcome, setOutcome] = useState<AdminAuditLogEntry["outcome"] | "all">("all");
  const d = q.data;

  return (
    <div className="mx-auto max-w-[1400px]">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">Admin overview</h1>
          <p className="mt-2 text-sm text-muted">Recent administrator and agent activity across the workspace.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Badge><Lock className="h-3 w-3" /> Endpoint privileges: admin</Badge>
          <Tabs value={tab} onChange={setTab} items={[{ value: "summary", label: "Summary" }, { value: "log", label: "Audit log" }, { value: "agents", label: "Agents" }]} />
        </div>
      </div>

      {q.error ? <Card><ErrorState error={q.error} onRetry={q.refetch} /></Card> : !d ? (
        <div className="space-y-5"><Card className="h-56 p-6"><Skeleton className="h-full" /></Card><Card className="p-6"><SkeletonRows rows={5} /></Card></div>
      ) : (
        <Reveal className="space-y-5" key={tab}>
          {tab === "summary" && (
            <>
              <Card data-reveal className="relative overflow-hidden">
                <Prism intensity={0.45} />
                <div className="relative grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-end">
                  <div className="grid grid-cols-3 gap-6">
                    {([
                      ["Authorized", d.authorized, "lime", "+33%"],
                      ["Blocked", d.blocked, "danger", "+15%"],
                      ["Alerts", d.alerts, "warn", "−22%"],
                    ] as const).map(([k, v, t, delta]) => (
                      <div key={k}>
                        <p className="text-sm text-muted">{k}</p>
                        <div className="mt-1 flex items-baseline gap-2">
                          <AnimatedNumber value={v} className="text-3xl font-semibold tracking-tight" />
                          <Badge tone={t}>{delta}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="text-right">
                    <AnimatedNumber value={d.authorized} className="block text-6xl font-semibold leading-none tracking-[-0.05em] sm:text-8xl" duration={2} />
                    <p className="mt-2 text-xs uppercase tracking-[0.14em] text-subtle">Authorized actions · 14 days</p>
                  </div>
                </div>
              </Card>
              <Card data-reveal>
                <CardHeader title="Daily activity" description="Authorized vs. blocked actions" />
                <div className="h-[260px] px-3 pb-4 pt-2">
                  <ResponsiveContainer>
                    <BarChart data={d.daily} margin={{ left: 0, right: 8, top: 10 }}>
                      <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: "#646a64", fontSize: 11 }} />
                      <Tooltip cursor={{ fill: "rgba(255,255,255,0.03)" }} contentStyle={{ background: "rgba(21,24,26,0.92)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, fontSize: 12 }} />
                      <Bar dataKey="authorized" stackId="a" fill="#c6f36b" fillOpacity={0.82} barSize={16} radius={[0, 0, 3, 3]} animationDuration={1000} />
                      <Bar dataKey="blocked" stackId="a" fill="#f47b6f" barSize={16} radius={[3, 3, 0, 0]} animationDuration={1200} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {d.agentHealth.map((a) => <AgentCard key={a.name} a={a} />)}
              </div>
            </>
          )}

          {tab === "agents" && (
            <div className="grid gap-4 sm:grid-cols-2">
              {d.agentHealth.map((a) => <AgentCard key={a.name} a={a} />)}
              <Card data-reveal className="p-5 sm:col-span-2">
                <p className="flex items-center gap-2 text-sm"><Activity className="h-4 w-4 text-lime" /> <AnimatedNumber value={d.activeJobs} /> active research jobs</p>
              </Card>
            </div>
          )}

          {tab === "log" && (
            <Card data-reveal>
              <CardHeader title="Audit log" action={<Tabs value={outcome} onChange={setOutcome} items={[{ value: "all", label: "All" }, { value: "authorized", label: "Authorized" }, { value: "blocked", label: "Blocked" }, { value: "alert", label: "Alerts" }]} />} />
              <div className="overflow-x-auto p-3">
                <table className="w-full min-w-[640px] text-sm">
                  <thead><tr className="text-left text-xs text-subtle"><th className="px-3 py-2 font-medium">When</th><th className="px-3 py-2 font-medium">Actor</th><th className="px-3 py-2 font-medium">Action</th><th className="px-3 py-2 font-medium">Target</th><th className="px-3 py-2 font-medium">Outcome</th></tr></thead>
                  <tbody>
                    {d.log.filter((l) => outcome === "all" || l.outcome === outcome).map((l) => {
                      const o = OUTCOME[l.outcome];
                      return (
                        <tr key={l.id} className="border-t border-line transition-colors hover:bg-white/[0.02]">
                          <td className="px-3 py-3 text-muted">{timeAgo(l.at)}</td>
                          <td className="px-3 py-3 font-mono text-[13px]">{l.actor}</td>
                          <td className="px-3 py-3">{l.action}</td>
                          <td className="px-3 py-3 text-muted">{l.target}</td>
                          <td className="px-3 py-3"><Badge tone={o.tone}><o.icon className="h-3 w-3" />{o.label}</Badge></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </Reveal>
      )}
    </div>
  );
}

function AgentCard({ a }: { a: { name: string; status: "operational" | "degraded" | "down"; latencyMs: number | null } }) {
  const tone = a.status === "operational" ? "bg-lime" : a.status === "degraded" ? "bg-warn" : "bg-danger";
  return (
    <Spotlight data-reveal className="surface p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">{a.name}</p>
        <span className="relative flex h-2.5 w-2.5"><span className={cn("absolute inset-0 animate-ping rounded-full opacity-50", tone)} /><span className={cn("relative h-2.5 w-2.5 rounded-full", tone)} /></span>
      </div>
      <p className="mt-3 text-xs capitalize text-muted">{a.status}</p>
      <p className="tabular mt-1 text-2xl font-semibold">{a.latencyMs ? `${(a.latencyMs / 1000).toFixed(2)}s` : "—"}</p>
      <p className="text-[11px] text-subtle">p50 latency</p>
    </Spotlight>
  );
}
