"use client";
import { markOnboarding } from "@/lib/onboarding";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";
import { ArrowRight, Bot, History, Pause, Play, Plus, Square, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useQuery } from "@/hooks/use-query";
import type { ResearchJob, ResearchSettings } from "@/types";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { ConfirmDialog } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Prism } from "@/components/motion/prism";
import { Composer } from "./composer";
import { JobStatusBadge } from "./job-status";
import { ResearchRadar } from "./radar";
import { StageStepper } from "./stage-stepper";
import { ActivityFeed } from "./activity-feed";
import { cn, timeAgo } from "@/lib/utils";

export function ResearchWorkspace() {
  useEffect(() => markOnboarding("research"), []);
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const toast = useToast();
  const jobId = params.get("job");
  const initialObjective = params.get("objective") ?? "";

  const facets = useQuery("facets", () => api.getFacets());
  const jobs = useQuery("jobs", () => api.listResearchJobs(), { pollMs: 5000 });
  const job = useQuery(jobId ? `job:${jobId}` : null, () => api.getResearchJob(jobId!), { pollMs: 1500 });
  const [starting, setStarting] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const select = (id: string | null) => {
    router.replace(id ? `${path}?job=${id}` : path, { scroll: false });
    setHistoryOpen(false);
  };

  const start = async (s: ResearchSettings) => {
    setStarting(true);
    try {
      const j = await api.startResearch(s);
      toast("success", "Research started", "You can leave this page — the job keeps running.");
      await jobs.refetch();
      select(j.id);
    } catch (e) {
      toast("error", "Could not start research", e instanceof Error ? e.message : undefined);
    } finally {
      setStarting(false);
    }
  };

  const history = (
    <div className="space-y-1">
      <Button variant="outline" size="sm" className="mb-3 w-full" onClick={() => select(null)}>
        <Plus className="h-3.5 w-3.5" /> New research
      </Button>
      {jobs.error ? <ErrorState error={jobs.error} onRetry={jobs.refetch} /> : !jobs.data ? <SkeletonRows rows={4} /> : jobs.data.length === 0 ? (
        <p className="px-2 py-6 text-center text-[13px] text-subtle">No research runs yet.</p>
      ) : (
        jobs.data.map((j) => (
          <button
            key={j.id}
            onClick={() => select(j.id)}
            className={cn("w-full rounded-xl border px-3 py-2.5 text-left transition-colors", j.id === jobId ? "border-line-strong bg-fg/[0.05]" : "border-transparent hover:bg-fg/[0.03]")}
          >
            <p className="line-clamp-2 text-[13px] leading-snug">{j.settings.objective}</p>
            <div className="mt-1.5 flex items-center justify-between">
              <JobStatusBadge status={j.status} />
              <span className="text-[11px] text-subtle">{timeAgo(j.createdAt)}</span>
            </div>
          </button>
        ))
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-[1500px]">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em]">AI Research</h1>
          <p className="mt-1 text-sm text-muted">Describe who you want to find. The agent discovers, verifies, audits and ranks.</p>
        </div>
        <Button variant="outline" size="sm" className="xl:hidden" onClick={() => setHistoryOpen((o) => !o)} aria-expanded={historyOpen}>
          <History className="h-4 w-4" /> History
        </Button>
      </div>

      {historyOpen && <Card className="mb-5 p-3 xl:hidden">{history}</Card>}

      <div className="grid gap-5 xl:grid-cols-[250px_1fr]">
        <aside className="hidden xl:block">
          <div className="sticky top-28">{history}</div>
        </aside>

        {!jobId ? (
          <IdleState initial={initialObjective} categories={facets.data?.categories ?? []} onStart={start} busy={starting} />
        ) : job.error ? (
          <Card><ErrorState error={job.error} onRetry={job.refetch} /></Card>
        ) : job.data === null ? (
          <Card><EmptyState icon={<XCircle />} title="Research job not found" body="It may have been removed." action={<Button size="sm" onClick={() => select(null)}>Start new research</Button>} /></Card>
        ) : !job.data ? (
          <div className="grid gap-5 lg:grid-cols-[1fr_320px]"><Card className="p-6"><SkeletonRows rows={8} /></Card><Card className="p-6"><Skeleton className="mx-auto aspect-square w-48 rounded-full" /></Card></div>
        ) : (
          <JobView job={job.data} categories={facets.data?.categories ?? []} onStart={start} starting={starting} onChange={async (fn) => {
            try {
              const next = await fn();
              job.setData(() => next);
              void jobs.refetch();
            } catch (e) {
              toast("error", "Action failed", e instanceof Error ? e.message : undefined);
            }
          }} />
        )}
      </div>
    </div>
  );
}

function IdleState({ initial, categories, onStart, busy }: { initial: string; categories: string[]; onStart: (s: ResearchSettings) => Promise<void>; busy: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-[24px] border border-line bg-surface/40 px-4 py-12 sm:px-10 sm:py-16">
      <div className="dot-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
      <Prism intensity={0.6} />
      <div className="relative mx-auto max-w-3xl">
        <div className="mx-auto mb-6 grid h-12 w-12 place-items-center rounded-2xl border border-brand/25 bg-brand/10 text-brand">
          <Bot className="h-6 w-6" />
        </div>
        <h2 className="text-balance text-center text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">What should we research?</h2>
        <p className="mx-auto mt-2 max-w-lg text-center text-sm text-muted">
          Be specific about place, type of business and what “opportunity” means to you. Jobs keep running if you leave this page.
        </p>
        <div className="mt-8">
          <Composer initial={initial} categories={categories} onStart={onStart} busy={busy} />
        </div>
      </div>
    </div>
  );
}

function JobView({
  job,
  categories,
  onStart,
  starting,
  onChange,
}: {
  job: ResearchJob;
  categories: string[];
  onStart: (s: ResearchSettings) => Promise<void>;
  starting: boolean;
  onChange: (fn: () => Promise<ResearchJob>) => Promise<void>;
}) {
  const [confirmStop, setConfirmStop] = useState(false);
  const target = job.counts.verified + job.counts.remaining;
  const pct = target ? Math.round((job.counts.verified / target) * 100) : 0;
  const s = job.settings;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_330px]">
      {/* Conversation column */}
      <div className="flex min-w-0 flex-col gap-4">
        <div className="ml-auto max-w-[85%] rounded-[14px] rounded-br-md border border-line-strong bg-elev-2 px-4 py-3">
          <p className="text-[15px] leading-relaxed">{s.objective}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {s.location && <Badge>{s.location}</Badge>}
            {s.category && <Badge>{s.category}</Badge>}
            <Badge>{s.targetCount} businesses</Badge>
            <Badge>{s.depth} depth</Badge>
            <Badge>{s.runAudits ? "With audits" : "No audits"}</Badge>
          </div>
        </div>

        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl border border-brand/25 bg-brand/10 text-brand"><Bot className="h-4 w-4" /></span>
            <div>
              <p className="text-sm font-medium">Research agent</p>
              <p className="text-xs text-subtle">Started {timeAgo(job.createdAt)} · {api.mode === "demo" ? "demo simulation" : "live"}</p>
            </div>
            <span className="ml-auto"><JobStatusBadge status={job.status} /></span>
          </div>
          <p className="text-sm leading-relaxed text-muted">
            Plan: discover up to <span className="text-fg">{s.targetCount}</span> businesses{s.category ? <> in <span className="text-fg">{s.category}</span></> : null}
            {s.location ? <> around <span className="text-fg">{s.location}</span></> : null}, check each one&apos;s listings, domains and social profiles before classifying its website
            {s.runAudits ? ", audit every site found" : ""}, then rank by opportunity.
          </p>
        </Card>

        <Card className="flex min-h-[320px] flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <p className="text-sm font-medium">Live activity</p>
            <span className="tabular text-xs text-subtle">{job.events.length} events</span>
          </div>
          <div className="max-h-[440px] flex-1 overflow-y-auto p-3">
            {job.events.length === 0 ? (
              <div className="space-y-2 p-2">
                <p className="text-[13px] text-muted">Waiting for the first results…</p>
                <Skeleton className="w-2/3" /><Skeleton className="w-1/2" />
              </div>
            ) : (
              <ActivityFeed events={job.events} />
            )}
          </div>
        </Card>

        {job.status === "failed" && (
          <Card className="border-danger/25 p-5">
            <p className="flex items-center gap-2 text-sm font-medium text-danger"><XCircle className="h-4 w-4" /> Research stopped</p>
            <p className="mt-1 text-sm text-muted">{job.error}</p>
          </Card>
        )}

        {(job.status === "completed" || job.status === "failed") && job.resultBusinessIds.length > 0 && (
          <Card className="gradient-border p-5">
            <p className="text-sm font-medium">{job.status === "completed" ? "Research complete" : "Partial results"}</p>
            <p className="mt-1 text-sm text-muted">
              {job.counts.verified} businesses verified{job.settings.runAudits ? `, ${job.counts.audited} websites audited` : ""}. Results are ranked by opportunity score.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/leads?job=${job.id}`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-accent-fg transition-transform active:scale-95">
                Review results <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Card>
        )}

        <div className="mt-2">
          <Composer compact categories={categories} onStart={onStart} busy={starting} />
        </div>
      </div>

      {/* Canvas column */}
      <div className="space-y-4 lg:sticky lg:top-28 lg:self-start">
        <Card className="relative overflow-hidden p-5">
          <div className="dot-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(circle,black,transparent_70%)]" />
          <div className="relative">
            <ResearchRadar jobId={job.id} discovered={job.counts.discovered} verified={job.counts.verified} status={job.status} />
            <div className="mt-4">
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="text-muted">Overall progress</span>
                <span className="tabular">{pct}%</span>
              </div>
              <Progress value={pct} label="Research progress" />
            </div>
          </div>
        </Card>

        <Card className="grid grid-cols-2 gap-px overflow-hidden bg-line p-0">
          {([
            ["Discovered", job.counts.discovered, "text-info"],
            ["Investigated", job.counts.investigated, "text-fg"],
            ["Verified", job.counts.verified, "text-brand"],
            ["Audited", job.counts.audited, "text-violet"],
          ] as const).map(([k, v, c]) => (
            <div key={k} className="bg-surface p-4">
              <p className="text-xs text-muted">{k}</p>
              <AnimatedNumber value={v} duration={0.6} className={cn("mt-1 block text-xl font-semibold", c)} />
            </div>
          ))}
          <div className="col-span-2 flex items-center justify-between bg-surface px-4 py-3 text-xs">
            <span className="text-muted">Remaining</span>
            <span className="tabular text-fg">{job.counts.remaining}</span>
          </div>
        </Card>

        <Card className="p-3">
          <p className="px-2 pb-2 pt-1 text-xs font-medium uppercase tracking-[0.14em] text-subtle">Workflow stage</p>
          <StageStepper job={job} />
        </Card>

        {(job.status === "processing" || job.status === "paused") && (
          <div className="flex gap-2">
            {job.status === "processing" ? (
              <Button className="flex-1" onClick={() => onChange(() => api.pauseResearch(job.id))}><Pause className="h-4 w-4" /> Pause</Button>
            ) : (
              <Button variant="primary" className="flex-1" onClick={() => onChange(() => api.resumeResearch(job.id))}><Play className="h-4 w-4" /> Resume</Button>
            )}
            <Button variant="danger" onClick={() => setConfirmStop(true)}><Square className="h-4 w-4" /> Stop</Button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmStop}
        onClose={() => setConfirmStop(false)}
        title="Stop this research job?"
        body="The agent will stop immediately. Businesses verified so far are kept, but the job can't be resumed."
        confirmLabel="Stop research"
        onConfirm={() => onChange(() => api.cancelResearch(job.id))}
      />
    </div>
  );
}
