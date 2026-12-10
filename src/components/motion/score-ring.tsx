"use client";
import { useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { cn, scoreTone, toneColor } from "@/lib/utils";

interface Segment {
  label: string;
  score: number | null;
}

/**
 * Interactive score ring. Animates on view; hovering/focusing reveals the
 * breakdown and thickens the stroke. `segments` adds a hoverable outer track.
 */
export function ScoreRing({
  score,
  size = 120,
  stroke = 9,
  label,
  segments,
  className,
}: {
  score: number | null;
  size?: number;
  stroke?: number;
  label?: string;
  segments?: Segment[];
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const r = (size - stroke) / 2 - (segments ? 8 : 0);
  const c = 2 * Math.PI * r;
  const tone = scoreTone(score);
  const shown = active !== null && segments ? segments[active] : null;

  useGSAP(
    () => {
      const arc = ref.current?.querySelector<SVGCircleElement>("[data-arc]");
      if (!arc || score == null) return;
      const target = c * (1 - score / 100);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        arc.style.strokeDashoffset = String(target);
        return;
      }
      gsap.fromTo(
        arc,
        { strokeDashoffset: c },
        { strokeDashoffset: target, duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: ref.current, start: "top 95%", once: true } },
      );
    },
    { scope: ref, dependencies: [score, c] },
  );

  const segR = size / 2 - 3;
  const segC = 2 * Math.PI * segR;
  const gap = 4;

  return (
    <div ref={ref} className={cn("group relative inline-grid place-items-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / 0.06)" strokeWidth={stroke} />
        {score != null && (
          <circle
            data-arc
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={toneColor[tone]}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c}
            className="transition-[stroke-width] duration-300 group-hover:[stroke-width:12]"
            style={{ filter: `drop-shadow(0 0 10px color-mix(in oklab, ${toneColor[tone]} 35%, transparent))` }}
          />
        )}
        {segments?.map((s, i) => {
          const len = segC / segments.length;
          const t = scoreTone(s.score);
          return (
            <circle
              key={s.label}
              cx={size / 2}
              cy={size / 2}
              r={segR}
              fill="none"
              stroke={toneColor[t]}
              strokeOpacity={active === null ? 0.45 : active === i ? 1 : 0.15}
              strokeWidth={active === i ? 5 : 3}
              strokeDasharray={`${len - gap} ${segC - len + gap}`}
              strokeDashoffset={-i * len}
              className="cursor-pointer transition-all duration-200"
              tabIndex={0}
              role="button"
              aria-label={`${s.label}: ${s.score ?? "not measured"}`}
              onPointerEnter={() => setActive(i)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="tabular font-semibold tracking-tight" style={{ fontSize: size * 0.26, color: shown ? toneColor[scoreTone(shown.score)] : undefined }}>
            {shown ? (shown.score ?? "—") : (score ?? "—")}
          </div>
          <div className="mx-auto max-w-[86%] truncate text-[10px] uppercase tracking-[0.08em] text-muted">
            {shown ? shown.label : (label ?? (score == null ? "No data" : "/ 100"))}
          </div>
        </div>
      </div>
    </div>
  );
}
