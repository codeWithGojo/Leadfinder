"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer } from "recharts";
import { AlertOctagon, AlertTriangle, ArrowUpRight, Bot, CheckCircle2, FileSearch, Gauge, RefreshCw, Ruler } from "lucide-react";
import { api } from "@/lib/api";
import { useQuery } from "@/hooks/use-query";
import type { AuditFinding, FindingOrigin } from "@/types";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { Reveal } from "@/components/motion/reveal";
import { ScoreRing } from "@/components/motion/score-ring";
import { TiltCard } from "@/components/motion/tilt-card";
import { Spotlight } from "@/components/motion/spotlight";
import { Prism } from "@/components/motion/prism";
import { cn, fmtDate } from "@/lib/utils";

function OriginBadge({ origin }: { origin: FindingOrigin }) {
  return origin === "measured" ? (
    <Badge tone="info"><Ruler className="h-3 w-3" /> Measured</Badge>
  ) : (
    <Badge tone="violet"><Bot className="h-3 w-3" /> AI assessment</Badge>
  );
}

export function AuditReport() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const biz = useQuery(`biz:${id}`, () => api.getBusiness(id));
  const audit = useQuery(`audit:${id}`, () => api.getAudit(id));
  const [origin, setOrigin] = useState<"all" | FindingOrigin>("all");
  const [requesting, setRequesting] = useState(false);

  const findings = useMemo(() => {
    const all = (audit.data?.categories ?? []).flatMap((c) => c.findings.map((f) => ({ ...f, category: c.label })));
    return origin === "all" ? all : all.filter((f) => f.origin === origin);
  }, [audit.data, origin]);

  const rerun = async () => {
    setRequesting(true);
    try {
      await api.requestAudit(id);
      toast("info", "Audit requested", "A new audit has been queued. Results appear here when the backend returns them.");
    } catch (e) {
      toast("error", "Could not request audit", e instanceof Error ? e.message : undefined);
    } finally {
      setRequesting(false);
    }
  };

  const err = biz.error ?? audit.error;
  if (err) return <Card><ErrorState error={err} onRetry={() => { void biz.refetch(); void audit.refetch(); }} /></Card>;
  if (!biz.data || audit.loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-80" />
        <div className="grid gap-5 lg:grid-cols-[360px_1fr]"><Card className="grid h-80 place-items-center"><Skeleton className="h-40 w-40 rounded-full" /></Card><Card className="h-80 p-6"><Skeleton className="h-full" /></Card></div>
      </div>
    );
  }
  const b = biz.data;
  const a = audit.data;
  if (!a) {
    return (
      <Card>
        <EmptyState
          icon={<FileSearch />}
          title={b.website.url ? "No audit available" : "No website to audit"}
          body={b.website.url ? "This site hasn't been audited yet. Results are never estimated — request an audit to measure it." : `${b.name} has no verified website.`}
          action={b.website.url ? <Button variant="primary" loading={requesting} onClick={rerun}>Request audit</Button> : <Link href={`/leads/${b.id}`} className="text-sm text-brand">Back to profile</Link>}
        />
      </Card>
    );
  }

  const groups: { key: AuditFinding["severity"]; title: string; icon: typeof CheckCircle2; tone: string }[] = [
    { key: "critical", title: "Critical issues", icon: AlertOctagon, tone: "text-danger" },
    { key: "warning", title: "Needs improvement", icon: AlertTriangle, tone: "text-warn" },
    { key: "pass", title: "What's working", icon: CheckCircle2, tone: "text-brand" },
  ];

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        crumbs={[{ label: "Businesses", href: "/leads" }, { label: b.name, href: `/leads/${b.id}` }, { label: "Audit" }]}
        title="Website audit"
        description={<span className="flex flex-wrap items-center gap-2"><a href={a.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-mono text-[13px] text-fg hover:text-brand">{a.url.replace("https://", "")}<ArrowUpRight className="h-3 w-3" /></a> · audited {fmtDate(a.createdAt)}</span>}
        actions={<Button variant="outline" onClick={rerun} loading={requesting}><RefreshCw className="h-4 w-4" /> Re-run audit</Button>}
      />

      <Reveal className="space-y-5">
        <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
          <Card data-reveal className="relative overflow-hidden p-6">
            <Prism intensity={0.5} />
            <div className="relative flex flex-col items-center text-center">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">Overall score</p>
              <ScoreRing className="mt-4" score={a.overallScore} size={200} stroke={12} segments={a.categories.map((c) => ({ label: c.label, score: c.score }))} />
              <p className="mt-3 text-xs text-subtle">Hover the outer ring for each category</p>
              <div className="mt-5 flex gap-2"><OriginBadge origin="measured" /><OriginBadge origin="ai" /></div>
            </div>
          </Card>
          <Card data-reveal>
            <CardHeader title="Category breakdown" description="Measured results come from automated checks; AI assessments are model opinions." />
            <div className="grid items-center gap-4 p-5 md:grid-cols-[1fr_1.1fr]">
              <div className="h-[260px]">
                <ResponsiveContainer>
                  <RadarChart data={a.categories.map((c) => ({ k: c.label.split(" ")[0], v: c.score ?? 0 }))} outerRadius="72%">
                    <PolarGrid stroke="var(--line)" />
                    <PolarAngleAxis dataKey="k" tick={{ fill: "var(--muted)", fontSize: 11 }} />
                    <Radar dataKey="v" stroke="var(--brand)" fill="var(--brand)" fillOpacity={0.18} strokeWidth={2} animationDuration={1200} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {a.categories.map((c) => (
                  <TiltCard key={c.key} max={8} className="rounded-2xl">
                    <Spotlight className="flex h-full items-center gap-3 rounded-2xl border border-line bg-fg/[0.02] p-3">
                      <ScoreRing score={c.score} size={52} stroke={5} label="" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium" title={c.label}>{c.label}</p>
                        <p className={cn("text-[11px]", c.origin === "measured" ? "text-info" : "text-violet")}>{c.origin === "measured" ? "Measured" : "AI assessed"}</p>
                      </div>
                    </Spotlight>
                  </TiltCard>
                ))}
              </div>
            </div>
          </Card>
        </div>

        <Card data-reveal>
          <CardHeader title="Core measurements" description="Raw technical results — not AI-generated" action={<Badge tone="info"><Gauge className="h-3 w-3" /> Measured</Badge>} />
          <div className="overflow-x-auto p-3">
            <table className="w-full min-w-[520px] text-sm">
              <thead><tr className="text-left text-xs text-subtle"><th className="px-3 py-2 font-medium">Metric</th><th className="px-3 py-2 font-medium">Result</th><th className="px-3 py-2 font-medium">Target</th><th className="px-3 py-2 font-medium">Status</th></tr></thead>
              <tbody>
                {a.metrics.map((m) => (
                  <tr key={m.label} className="border-t border-line">
                    <td className="px-3 py-3">{m.label}</td>
                    <td className="tabular px-3 py-3 font-mono text-[13px]">{m.value}</td>
                    <td className="px-3 py-3 text-muted">{m.target}</td>
                    <td className="px-3 py-3">{m.ok ? <Badge tone="lime">Pass</Badge> : <Badge tone="danger">Fail</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div data-reveal className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium">Findings & recommended fixes</h2>
          <Tabs value={origin} onChange={setOrigin} items={[{ value: "all", label: "All" }, { value: "measured", label: "Measured" }, { value: "ai", label: "AI assessed" }]} />
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {groups.map((g) => {
            const list = findings.filter((f) => f.severity === g.key);
            return (
              <Card data-reveal key={g.key} className="flex flex-col">
                <div className="flex items-center gap-2 border-b border-line px-5 py-4">
                  <g.icon className={cn("h-4 w-4", g.tone)} />
                  <p className="text-sm font-medium">{g.title}</p>
                  <span className="tabular ml-auto text-xs text-subtle">{list.length}</span>
                </div>
                <ul className="flex-1 space-y-3 p-4">
                  {list.length === 0 ? <li className="py-6 text-center text-[13px] text-subtle">Nothing here.</li> : list.map((f) => (
                    <li key={f.id} className="rounded-xl border border-line bg-fg/[0.015] p-3.5 transition-colors hover:border-line-strong">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[13px] font-medium">{f.title}</p>
                        <span className="shrink-0 text-[10px] uppercase tracking-wider text-subtle">{f.category}</span>
                      </div>
                      <p className="mt-1 text-[13px] text-muted">{f.detail}</p>
                      {f.recommendation && g.key !== "pass" && <p className="mt-2 rounded-lg bg-fg/[0.03] px-2.5 py-2 text-[12px] text-fg"><span className="text-brand">Fix: </span>{f.recommendation}</p>}
                      <div className="mt-2"><OriginBadge origin={f.origin} /></div>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>

        <div data-reveal className="gradient-border rounded-[20px]">
          <Card className="flex flex-col gap-4 border-transparent p-6 md:flex-row md:items-center">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">Website redesign opportunity</p>
                <Badge tone={a.redesignOpportunity.level === "high" ? "lime" : a.redesignOpportunity.level === "medium" ? "warn" : "neutral"}>{a.redesignOpportunity.level}</Badge>
              </div>
              <p className="mt-2 max-w-3xl text-[15px] leading-relaxed">{a.redesignOpportunity.summary}</p>
            </div>
            <Link href={`/pitches?business=${b.id}&service=redesign`} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-accent-fg transition-transform active:scale-95">
              Draft redesign proposal <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Card>
        </div>
      </Reveal>
    </div>
  );
}
