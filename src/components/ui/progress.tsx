import { cn, scoreTone, toneColor } from "@/lib/utils";

export function Progress({ value, max = 100, className, color, label }: { value: number; max?: number; className?: string; color?: string; label?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} className={cn("h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]", className)}>
      <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${pct}%`, background: color ?? "var(--color-lime)" }} />
    </div>
  );
}

/** Compact score pill + bar used in tables. */
export function ScoreBar({ score, className }: { score: number | null; className?: string }) {
  const t = scoreTone(score);
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="tabular w-7 text-right text-[13px] font-medium" style={{ color: toneColor[t] }}>
        {score ?? "—"}
      </span>
      <div className="h-1 w-16 overflow-hidden rounded-full bg-white/[0.06]">
        <div className="h-full rounded-full" style={{ width: `${score ?? 0}%`, background: toneColor[t] }} />
      </div>
    </div>
  );
}
