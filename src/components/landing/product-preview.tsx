"use client";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, CircleSlash, Globe2, Loader2, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SampleTag } from "@/components/ui/sample-tag";
import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";

const STATES = [
  { id: "run", label: "Research run" },
  { id: "table", label: "Ranked leads" },
  { id: "score", label: "Opportunity score" },
] as const;
type StateId = (typeof STATES)[number]["id"];

const LEADS = [
  { name: "Baobab Kitchen", meta: "Restaurant · Lagos", status: "No website", score: 92 },
  { name: "Pearl Dental Studio", meta: "Dental clinic · Nairobi", status: "Slow mobile site", score: 86 },
  { name: "Crown Hair Studio", meta: "Salon · Accra", status: "No SSL", score: 78 },
  { name: "Forge Athletics", meta: "Gym · Cairo", status: "Good site", score: 34 },
];

const FACTORS = [
  { label: "No website (4 sources agree)", w: 35, on: true },
  { label: "Weak Google profile", w: 15, on: true },
  { label: "No active socials", w: 10, on: true },
  { label: "4.6★ from 212 reviews", w: 20, on: true },
  { label: "Slow site", w: 12, on: false },
];

/** HTML/CSS mock of the app that cycles: research run → ranked leads → score breakdown. Illustrative sample data. */
export function ProductPreview() {
  const reduced = usePrefersReducedMotion();
  const [state, setState] = useState<StateId>("run");
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // Only cycle while the preview is on screen: no timers or re-renders off-screen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || paused || !inView) return;
    const t = setInterval(() => setState((s) => STATES[(STATES.findIndex((x) => x.id === s) + 1) % STATES.length].id), 4200);
    return () => clearInterval(t);
  }, [reduced, paused, inView]);

  return (
    <div ref={root} className="surface overflow-hidden" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <div className="flex gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-fg/15" /><span className="h-2.5 w-2.5 rounded-full bg-fg/15" /><span className="h-2.5 w-2.5 rounded-full bg-fg/15" />
        </div>
        <div role="tablist" aria-label="Preview step" className="flex flex-wrap gap-1">
          {STATES.map((s) => (
            <button
              key={s.id}
              role="tab"
              type="button"
              aria-selected={state === s.id}
              onClick={() => setState(s.id)}
              className={cn("min-h-9 rounded-lg px-3 text-xs font-medium max-sm:min-h-11 transition-colors duration-150", state === s.id ? "bg-fg/[0.08] text-fg" : "text-muted hover:text-fg")}
            >
              {s.label}
            </button>
          ))}
        </div>
        <SampleTag className="ml-auto" />
      </div>
      <div className="relative min-h-[340px] p-4 sm:p-6" role="tabpanel" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={state} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}>
            {state === "run" && <RunState />}
            {state === "table" && <TableState />}
            {state === "score" && <ScoreState />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function RunState() {
  const steps = [
    { icon: Search, text: "Found 48 restaurants in Lagos", done: true },
    { icon: Globe2, text: "Checked listings, domains and socials for each", done: true },
    { icon: CircleSlash, text: "17 have no website (all sources agree)", done: true },
    { icon: Loader2, text: "Auditing 22 websites…", done: false },
  ];
  return (
    <div className="grid gap-5 md:grid-cols-[1fr_220px]">
      <div>
        <p className="text-xs text-subtle">Objective</p>
        <p className="mt-1 text-[15px] font-medium">Restaurants in Lagos without a good website</p>
        <ul className="mt-5 space-y-3">
          {steps.map((s) => (
            <li key={s.text} className="flex items-center gap-3 text-sm">
              <span className={cn("grid h-8 w-8 place-items-center rounded-lg border", s.done ? "border-brand/30 bg-brand/10 text-brand" : "border-line text-muted")}>
                <s.icon className={cn("h-4 w-4", !s.done && "motion-safe:animate-spin")} aria-hidden />
              </span>
              <span className={s.done ? "text-fg" : "text-muted"}>{s.text}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-2xl border border-line p-4">
        <p className="text-xs text-subtle">Progress</p>
        <p className="tabular mt-1 text-3xl font-semibold">78%</p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-fg/[0.08]"><div className="h-full w-[78%] rounded-full bg-accent" /></div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div><dt className="text-subtle">Discovered</dt><dd className="tabular text-base font-medium">48</dd></div>
          <div><dt className="text-subtle">Verified</dt><dd className="tabular text-base font-medium">41</dd></div>
        </dl>
      </div>
    </div>
  );
}

function TableState() {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px] text-left text-sm">
        <caption className="sr-only">Sample ranked leads</caption>
        <thead>
          <tr className="text-xs text-subtle">
            <th scope="col" className="pb-3 font-medium">Business</th>
            <th scope="col" className="pb-3 font-medium">Website</th>
            <th scope="col" className="pb-3 text-right font-medium">Opportunity</th>
          </tr>
        </thead>
        <tbody>
          {LEADS.map((l, i) => (
            <tr key={l.name} className="border-t border-line">
              <td className="py-3"><p className="font-medium">{l.name}</p><p className="text-xs text-subtle">{l.meta}</p></td>
              <td className="py-3 text-muted">{l.status}</td>
              <td className="py-3 text-right">
                <span className={cn("tabular inline-flex h-7 min-w-10 items-center justify-center rounded-lg px-2 text-sm font-semibold", l.score >= 65 ? "bg-brand/12 text-brand" : "bg-fg/[0.06] text-muted", i === 0 && "shadow-glow")}>{l.score}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ScoreState() {
  return (
    <div className="grid gap-6 md:grid-cols-[200px_1fr]">
      <div className="flex flex-col items-center justify-center rounded-2xl border border-line p-5">
        <p className="tabular text-5xl font-semibold text-brand">92</p>
        <p className="mt-1 text-xs text-subtle">Opportunity · Baobab Kitchen</p>
      </div>
      <div>
        <p className="text-sm font-medium">Why this lead</p>
        <ul className="mt-3 space-y-2.5">
          {FACTORS.map((f) => (
            <li key={f.label} className="grid grid-cols-[1fr_auto] items-center gap-3 text-sm">
              <span className={cn("flex items-center gap-2", f.on ? "text-fg" : "text-subtle line-through")}>
                <CheckCircle2 className={cn("h-3.5 w-3.5 shrink-0", f.on ? "text-brand" : "text-subtle")} aria-hidden />{f.label}
              </span>
              <span className="tabular text-xs text-muted">{f.on ? `+${f.w}` : "0"}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-subtle">Each fact links to its source in the app.</p>
      </div>
    </div>
  );
}
