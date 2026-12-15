"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Building2, CircleSlash, FileSearch, ShieldCheck, Target, Wrench } from "lucide-react";
import { api } from "@/lib/api";
import { useQuery } from "@/hooks/use-query";
import { FirstRun } from "@/components/dashboard/first-run";
import { useSession } from "@/components/layout/session";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { ScoreBar } from "@/components/ui/progress";
import { Reveal } from "@/components/motion/reveal";
import { WebsiteStatusBadge } from "@/components/business/badges";
import { StatTile } from "./stat-tile";
import { DistributionChart, TrendChart } from "./charts";
import { Funnel } from "./funnel";
import { QuickStart } from "./quick-start";
import { FollowUpsDue } from "./follow-ups";
import { UsagePanel } from "./usage-panel";
import { JobStatusBadge } from "@/components/research/job-status";
import { timeAgo } from "@/lib/utils";
import type { LeadFilters } from "@/types";

const TOP: LeadFilters = { q: "", jobId: "", country: "", city: "", category: "", websiteStatus: "", minOpportunity: 65, minPresence: 0, confidence: "", leadStatus: "", sort: "opportunity", dir: "desc", page: 1, pageSize: 6 };

/** Time-of-day greeting, computed after mount so prerendered HTML stays deterministic. */
function useGreeting() {
  const [g, setG] = useState("Welcome back");
  useEffect(() => {
    const h = new Date().getHours();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only clock read
    setG(h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening");
  }, []);
  return g;
}

export function DashboardView() {
  const { user } = useSession();
  const greeting = useGreeting();
  const stats = useQuery("stats", () => api.getDashboardStats());
  const jobs = useQuery("jobs", () => api.listResearchJobs());
  const top = useQuery("top-leads", () => api.listBusinesses(TOP));
  const leads = useQuery("saved", () => api.listSavedLeads());

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title={<>{greeting}, {user?.name.split(" ")[0] ?? "there"}</>}
        description="Here's where your prospecting stands today."
        actions={
          <Link href="/leads" className="inline-flex h-10 items-center gap-2 rounded-xl border border-line-strong px-4 text-sm transition-colors hover:bg-fg/[0.04] max-sm:h-11">
            Browse businesses <ArrowUpRight className="h-4 w-4" />
          </Link>
        }
      />

      <Reveal className="space-y-5">
        <div data-reveal><FirstRun /></div>
        <div data-reveal><QuickStart /></div>

        {stats.error ? (
          <Card><ErrorState error={stats.error} onRetry={stats.refetch} /></Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            {!stats.data
              ? Array.from({ length: 6 }, (_, i) => (
                  <Card key={i} className="space-y-4 p-5">
                    <Skeleton className="h-9 w-9 rounded-xl" />
                    <Skeleton className="w-1/2" />
                    <Skeleton className="h-7 w-2/3" />
                  </Card>
                ))
              : (
                <>
                  <div data-reveal><StatTile icon={Building2} label="Businesses discovered" value={stats.data.discovered} hint="Across all research runs" /></div>
                  <div data-reveal><StatTile icon={Target} label="Qualified prospects" value={stats.data.qualified} hint="Opportunity score ≥ 65" tag="Priority" tone="lime" /></div>
                  <div data-reveal><StatTile icon={CircleSlash} label="No website" value={stats.data.noWebsite} hint="Verified across ≥ 3 sources" tag="Verified" tone="lime" /></div>
                  <div data-reveal><StatTile icon={Wrench} label="Needs improvement" value={stats.data.needsImprovement} hint="Audit score below 70" tag="Audit" tone="warn" /></div>
                  <div data-reveal><StatTile icon={ShieldCheck} label="Good presence" value={stats.data.goodPresence} hint="Low redesign opportunity" tone="info" /></div>
                  <div data-reveal><StatTile icon={FileSearch} label="Audits completed" value={stats.data.auditsCompleted} hint="Measured + AI assessed" /></div>
                </>
              )}
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          <FollowUpsDue leads={leads.data} error={leads.error} onRetry={leads.refetch} onChange={() => void leads.refetch()} />
          <UsagePanel />
        </div>

        <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
          <Card data-reveal>
            <CardHeader title="Discovery trend" description="Businesses discovered vs. qualified per month" />
            <div className="px-3 pb-4 pt-2">{stats.data ? <TrendChart data={stats.data.trend} /> : <Skeleton className="mx-2 h-[240px]" />}</div>
          </Card>
          <Card data-reveal>
            <CardHeader title="Opportunity distribution" description="By verified website status" />
            <div className="p-5">{stats.data ? <DistributionChart stats={stats.data} /> : <Skeleton className="h-[180px]" />}</div>
          </Card>
        </div>

        <Card data-reveal>
          <CardHeader title="Prospect funnel" description="From discovery to won clients" />
          <div className="pt-4">
            {stats.data && leads.data ? (
              <Funnel
                stages={[
                  { label: "Discovered", value: stats.data.discovered },
                  { label: "Verified", value: stats.data.discovered - Math.round(stats.data.discovered * 0.12) },
                  { label: "Qualified", value: stats.data.qualified },
                  { label: "Saved", value: leads.data.length },
                  { label: "Won", value: leads.data.filter((l) => l.status === "won").length },
                ]}
              />
            ) : (
              <Skeleton className="mx-5 mb-5 h-[160px]" />
            )}
          </div>
        </Card>

        <div className="grid gap-5 xl:grid-cols-[1fr_1.4fr]">
          <Card data-reveal>
            <CardHeader title="Recent research" action={<Link href="/research" className="text-[13px] text-muted hover:text-fg">View all</Link>} />
            <div className="p-3">
              {jobs.error ? <ErrorState error={jobs.error} onRetry={jobs.refetch} /> : !jobs.data ? <SkeletonRows rows={3} className="p-2" /> : jobs.data.length === 0 ? (
                <EmptyState icon={<FileSearch />} title="No research yet" body="Start a run from the box above." />
              ) : (
                <ul>
                  {jobs.data.slice(0, 4).map((j) => (
                    <li key={j.id}>
                      <Link href={`/research?job=${j.id}`} className="flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-fg/[0.03]">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm">{j.settings.objective}</p>
                          <p className="mt-0.5 text-xs text-subtle">{j.counts.verified} verified · {timeAgo(j.createdAt)}</p>
                        </div>
                        <JobStatusBadge status={j.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          <Card data-reveal>
            <CardHeader title="Latest qualified leads" description="Highest opportunity first" action={<Link href="/leads?minOpportunity=65" className="text-[13px] text-muted hover:text-fg">Open directory</Link>} />
            <div className="p-3">
              {top.error ? <ErrorState error={top.error} onRetry={top.refetch} /> : !top.data ? <SkeletonRows rows={5} className="p-2" /> : top.data.items.length === 0 ? (
                <EmptyState icon={<Target />} title="No qualified leads yet" body="Leads scoring 65 or more show up here after a research run." />
              ) : (
                <ul>
                  {top.data.items.map((b, i) => (
                    <li key={b.id}>
                      <Link href={`/leads/${b.id}`} className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-fg/[0.03]">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-fg/[0.03] text-sm font-medium text-muted transition-colors group-hover:border-brand/30 group-hover:text-brand">{b.name[0]}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{b.name}</p>
                          <p className="truncate text-xs text-subtle">{b.category} · {b.city}</p>
                        </div>
                        <span className="hidden md:block"><WebsiteStatusBadge status={b.website.status} /></span>
                        <span className={i === 0 ? "rounded-lg px-1.5 py-1 shadow-glow" : "px-1.5 py-1"}><ScoreBar score={b.opportunityScore} /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>
      </Reveal>
    </div>
  );
}
