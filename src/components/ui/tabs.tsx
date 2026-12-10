"use client";
import { motion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";

/** Segmented tabs with a sliding indicator (shared layout animation). */
export function Tabs<T extends string>({ value, onChange, items, className }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[]; className?: string }) {
  const id = useId();
  return (
    <div role="tablist" className={cn("inline-flex rounded-xl border border-line bg-fg/[0.02] p-1", className)}>
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button
            key={it.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(it.value)}
            className={cn("relative whitespace-nowrap rounded-[9px] px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 max-sm:min-h-11", active ? "text-fg" : "text-muted hover:text-fg")}
          >
            {active && <motion.span layoutId={`tab-${id}`} className="absolute inset-0 rounded-[9px] border border-line-strong bg-elev-2" transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }} />}
            <span className="relative flex items-center gap-1.5">
              {it.label}
              {it.count != null && <span className="tabular text-[11px] text-subtle">{it.count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
