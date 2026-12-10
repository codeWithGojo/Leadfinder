import { Check } from "lucide-react";
import type { ResearchJob, ResearchStage } from "@/types";
import { cn } from "@/lib/utils";

export const STAGES: { key: ResearchStage; label: string }[] = [
  { key: "planning", label: "Planning" },
  { key: "discovering", label: "Discovering" },
  { key: "investigating", label: "Investigating" },
  { key: "verifying", label: "Verifying websites" },
  { key: "auditing", label: "Auditing" },
  { key: "ranking", label: "Ranking" },
];

export function StageStepper({ job }: { job: ResearchJob }) {
  const idx = job.stage === "done" ? STAGES.length : STAGES.findIndex((s) => s.key === job.stage);
  return (
    <ol className="space-y-1">
      {STAGES.map((s, i) => {
        const done = i < idx;
        const current = i === idx && job.status !== "completed";
        const skipped = s.key === "auditing" && !job.settings.runAudits;
        return (
          <li key={s.key} className={cn("flex items-center gap-3 rounded-lg px-2 py-1.5 text-[13px]", current && "bg-fg/[0.04]")}>
            <span
              className={cn(
                "grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px]",
                done ? "border-brand bg-accent text-accent-fg" : current ? "border-brand/60 text-brand" : "border-line-strong text-subtle",
              )}
            >
              {done ? <Check className="h-3 w-3" strokeWidth={3} /> : current && job.status === "processing" ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> : i + 1}
            </span>
            <span className={cn(done ? "text-muted" : current ? "text-fg" : "text-subtle", skipped && "line-through")}>{s.label}</span>
            {current && job.status === "paused" && <span className="ml-auto text-[11px] text-warn">Paused</span>}
          </li>
        );
      })}
    </ol>
  );
}
