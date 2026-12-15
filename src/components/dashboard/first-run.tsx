"use client";
import Link from "next/link";
import { ArrowRight, Check, X } from "lucide-react";
import { markOnboarding, useOnboarding, type OnboardingStep } from "@/lib/onboarding";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const STEPS: { key: OnboardingStep; title: string; body: string; href: string; cta: string }[] = [
  { key: "research", title: "Open a research run", body: "See how the agent finds, verifies and audits businesses.", href: "/research", cta: "Open research" },
  { key: "evidence", title: "Check why a lead scored high", body: "Click any opportunity score to see each factor and its source.", href: "/leads", cta: "Browse businesses" },
  { key: "pipeline", title: "Review your pipeline", body: "Move saved prospects through statuses and set follow-ups.", href: "/crm", cta: "Open pipeline" },
  { key: "pitch", title: "Draft a WhatsApp pitch", body: "Generate drafts that cite the evidence. You always send them yourself.", href: "/pitches", cta: "Draft a pitch" },
];

/** Guided first run. Each step completes when you actually do it; progress stays in this browser. */
export function FirstRun() {
  const state = useOnboarding();
  const push = useToast();
  const done = STEPS.filter((s) => state[s.key]).length;
  if (state.dismissed || done === STEPS.length) return null;
  const next = STEPS.find((s) => !state[s.key]);

  return (
    <section aria-labelledby="first-run-h" className="surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="first-run-h" className="text-[15px] font-medium">Get to know LocalLead</h2>
          <p className="mt-0.5 text-sm text-muted">Four quick steps through the core workflow. {done} of {STEPS.length} done.</p>
        </div>
        <button
          type="button"
          aria-label="Hide getting started"
          onClick={() => {
            markOnboarding("dismissed");
            push("info", "Getting started hidden", undefined, { label: "Undo", onClick: () => markOnboarding("dismissed", false) });
          }}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-subtle transition-colors duration-150 hover:bg-fg/[0.05] hover:text-fg max-sm:h-11 max-sm:w-11"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-fg/[0.07]" role="progressbar" aria-label="Getting started progress" aria-valuemin={0} aria-valuemax={STEPS.length} aria-valuenow={done}>
        <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${(done / STEPS.length) * 100}%` }} />
      </div>
      <ol className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((s, i) => {
          const complete = Boolean(state[s.key]);
          const current = s.key === next?.key;
          return (
            <li key={s.key} className={cn("flex flex-col rounded-xl border p-4", current ? "border-brand/40 bg-brand/[0.05]" : "border-line")}>
              <div className="flex items-center gap-2">
                <span className={cn("grid h-5 w-5 place-items-center rounded-full text-[11px] font-medium", complete ? "bg-accent text-accent-fg" : "bg-fg/[0.07] text-muted")} aria-hidden>
                  {complete ? <Check className="h-3 w-3" /> : i + 1}
                </span>
                <p className={cn("text-sm font-medium", complete && "text-muted line-through decoration-subtle")}>
                  {s.title}
                  <span className="sr-only">{complete ? " (done)" : ""}</span>
                </p>
              </div>
              <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-muted">{s.body}</p>
              {!complete && (
                <Link href={s.href} className="mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-brand max-sm:min-h-11">
                  {s.cta} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
