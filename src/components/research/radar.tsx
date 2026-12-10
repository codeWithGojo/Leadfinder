"use client";
import { useMemo, useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { hash } from "@/lib/mock/data";
import type { ResearchJobStatus } from "@/types";

/**
 * Research activity visual: a radar sweep while the agent works; each discovered
 * business appears as a blip at a stable position. Sweep stops when paused/finished.
 */
export function ResearchRadar({ jobId, discovered, verified, status }: { jobId: string; discovered: number; verified: number; status: ResearchJobStatus }) {
  const ref = useRef<HTMLDivElement>(null);
  const blips = useMemo(
    () =>
      Array.from({ length: Math.min(discovered, 60) }, (_, i) => {
        const h = hash(`${jobId}-${i}`);
        const a = ((h % 3600) / 3600) * Math.PI * 2;
        const r = 18 + ((h >> 12) % 70);
        return { x: 100 + Math.cos(a) * r, y: 100 + Math.sin(a) * r, v: i < verified };
      }),
    [jobId, discovered, verified],
  );
  const active = status === "processing";

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const sweep = ref.current?.querySelector("[data-sweep]");
      if (!sweep) return;
      const tw = gsap.to(sweep, { rotate: 360, duration: 3.2, ease: "none", repeat: -1, transformOrigin: "100px 100px" });
      if (!active) tw.pause();
      return () => tw.kill();
    },
    { scope: ref, dependencies: [active] },
  );

  useGSAP(
    () => {
      const last = ref.current?.querySelectorAll("[data-blip]");
      if (!last?.length) return;
      gsap.fromTo(last[last.length - 1], { scale: 0, transformOrigin: "center" }, { scale: 1, duration: 0.5, ease: "back.out(3)" });
    },
    { scope: ref, dependencies: [blips.length] },
  );

  return (
    <div ref={ref} className="relative mx-auto aspect-square w-full max-w-[260px]">
      <svg viewBox="0 0 200 200" className="h-full w-full">
        <defs>
          <radialGradient id="rg" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.08" />
            <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--brand)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--brand)" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r="96" fill="url(#rg)" />
        {[32, 58, 84].map((r) => (
          <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="var(--line)" />
        ))}
        <line x1="100" y1="6" x2="100" y2="194" stroke="var(--line)" />
        <line x1="6" y1="100" x2="194" y2="100" stroke="var(--line)" />
        <g data-sweep style={{ opacity: active ? 1 : 0.25 }}>
          <path d="M100 100 L196 100 A96 96 0 0 0 167.9 32.1 Z" fill="url(#sweep)" />
          <line x1="100" y1="100" x2="196" y2="100" stroke="var(--brand)" strokeOpacity="0.7" />
        </g>
        {blips.map((b, i) => (
          <circle key={i} data-blip cx={b.x} cy={b.y} r={b.v ? 2.8 : 2.2} fill={b.v ? "var(--brand)" : "var(--chart-1)"} opacity={b.v ? 1 : 0.7} />
        ))}
        <circle cx="100" cy="100" r="4" fill="var(--brand)" />
      </svg>
      {active && <span className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 animate-pulse-ring rounded-full border border-brand/50" />}
    </div>
  );
}
