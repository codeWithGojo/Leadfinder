"use client";
import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { cn } from "@/lib/utils";

/**
 * Prism refraction backdrop: a few translucent shards with a dispersed spectrum
 * edge, slowly drifting. Restrained — sits behind content at low opacity.
 */
const SHARDS = [
  { pos: "-top-[20%] left-[6%] h-[75%] w-[40%]", clip: "polygon(50% 0, 100% 85%, 0 100%)", blur: 48, o: 0.9 },
  { pos: "top-[5%] right-[2%] h-[65%] w-[32%]", clip: "polygon(0 0, 100% 30%, 40% 100%)", blur: 64, o: 0.6 },
  { pos: "bottom-[-25%] left-[35%] h-[55%] w-[34%]", clip: "polygon(20% 0, 100% 50%, 0 100%)", blur: 72, o: 0.45 },
];

export function Prism({ className, intensity = 1 }: { className?: string; intensity?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.utils.toArray<HTMLElement>("[data-shard]", ref.current).forEach((el, i) => {
        gsap.to(el, {
          delay: 2.5,
          rotate: `+=${i % 2 ? -14 : 12}`,
          xPercent: i % 2 ? 6 : -5,
          yPercent: i % 2 ? -4 : 5,
          duration: 9 + i * 2.5,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
        });
      });
    },
    { scope: ref },
  );

  const spectrum =
    "conic-gradient(from 200deg at 50% 50%, transparent, color-mix(in oklab, var(--brand) 55%, transparent), color-mix(in oklab, var(--info) 50%, transparent), color-mix(in oklab, var(--violet) 45%, transparent), color-mix(in oklab, var(--danger) 25%, transparent), transparent)";

  return (
    <div ref={ref} aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} style={{ opacity: `calc(var(--prism-opacity) * ${intensity})` }}>
      {SHARDS.map((sh, i) => (
        // The shard is painted at 1/4 size with 1/4 blur, then scaled up: same look,
        // ~16x cheaper to rasterize. will-change keeps it on its own GPU layer so the
        // drift never re-runs the blur on the main thread.
        <div key={i} data-shard className={cn("absolute mix-blend-[var(--prism-blend)] will-change-transform", sh.pos)} style={{ opacity: sh.o }}>
          <div className="h-1/4 w-1/4 origin-top-left scale-[4]" style={{ filter: `blur(${sh.blur / 4}px)` }}>
            <div className="h-full w-full" style={{ background: spectrum, clipPath: sh.clip }} />
          </div>
        </div>
      ))}
      {/* crisp refraction line */}
      <div className="absolute left-[18%] top-0 h-full w-px rotate-[24deg] bg-gradient-to-b from-transparent via-fg/25 to-transparent" />
    </div>
  );
}
