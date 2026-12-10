"use client";
import { motion } from "motion/react";
import { useState } from "react";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { cn } from "@/lib/utils";

/** Prospect funnel (inspired by sales-funnel layouts): columns with a flowing band, hover isolates a stage. */
export function Funnel({ stages }: { stages: { label: string; value: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...stages.map((s) => s.value), 1);
  const w = 1000, h = 150;
  const step = w / stages.length;
  const pts = stages.map((s, i) => ({ x: i * step + step / 2, y: (s.value / max) * (h * 0.9) }));
  const top = [`M0 ${h / 2 - pts[0].y / 2}`, ...pts.map((p) => `L${p.x} ${h / 2 - p.y / 2}`), `L${w} ${h / 2 - pts[pts.length - 1].y / 2}`].join(" ");
  const bottom = [`L${w} ${h / 2 + pts[pts.length - 1].y / 2}`, ...[...pts].reverse().map((p) => `L${p.x} ${h / 2 + p.y / 2}`), `L0 ${h / 2 + pts[0].y / 2} Z`].join(" ");

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[620px]">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${stages.length}, 1fr)` }}>
          {stages.map((s, i) => (
            <button
              key={s.label}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className={cn("border-l border-line px-4 pb-3 text-left transition-opacity first:border-l-0", hover !== null && hover !== i && "opacity-40")}
            >
              <p className="text-[13px] text-muted">{s.label}</p>
              <div className="mt-1 flex items-baseline gap-2">
                <AnimatedNumber value={s.value} className="text-[26px] font-semibold tracking-tight" />
                {i > 0 && (
                  <span className="tabular rounded-md bg-white/[0.05] px-1.5 py-0.5 text-[11px] text-muted">
                    {Math.round((s.value / stages[i - 1].value) * 100)}%
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-[130px] w-full">
          <defs>
            <linearGradient id="fun" x1="0" x2="1">
              <stop offset="0%" stopColor="#7fa8ff" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#c6f36b" stopOpacity="0.55" />
            </linearGradient>
          </defs>
          {stages.map((_, i) => (
            <rect key={i} x={i * step} y={0} width={step} height={h} fill={hover === i ? "rgba(255,255,255,0.04)" : "transparent"} />
          ))}
          <motion.path d={`${top} ${bottom}`} fill="url(#fun)" initial={{ opacity: 0, scaleY: 0.2 }} whileInView={{ opacity: 1, scaleY: 1 }} viewport={{ once: true }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} style={{ transformOrigin: "center" }} />
        </svg>
      </div>
    </div>
  );
}
