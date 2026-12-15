"use client";
import { useRef, type ReactNode } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { cn } from "@/lib/utils";

/**
 * Scroll-triggered reveal. Any descendant marked `data-reveal` fades/lifts in,
 * batched so siblings stagger together as they enter the viewport.
 */
export function Reveal({ children, className, stagger = 0.04 }: { children: ReactNode; className?: string; stagger?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      // Never hide what is already on screen: content above the fold renders
      // immediately (no blank area while scripts load); only content further
      // down fades in as it is scrolled to.
      const fold = window.innerHeight * 0.92;
      const els = gsap.utils.toArray<HTMLElement>("[data-reveal]", ref.current).filter((el) => el.getBoundingClientRect().top > fold);
      if (!els.length) return;
      gsap.set(els, { autoAlpha: 0, y: 12 });
      ScrollTrigger.batch(els, {
        start: "top 95%",
        once: true,
        onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.24, ease: "power2.out", stagger, overwrite: true }),
      });
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className={cn(className)}>
      {children}
    </div>
  );
}
