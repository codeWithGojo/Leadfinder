"use client";
import { useRef, type ReactNode } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { cn } from "@/lib/utils";

/**
 * Scroll-triggered reveal. Any descendant marked `data-reveal` fades/lifts in,
 * batched so siblings stagger together as they enter the viewport.
 */
export function Reveal({ children, className, stagger = 0.06 }: { children: ReactNode; className?: string; stagger?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const els = gsap.utils.toArray<HTMLElement>("[data-reveal]", ref.current);
      if (!els.length) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.set(els, { autoAlpha: 0, y: 18, filter: "blur(4px)" });
      ScrollTrigger.batch(els, {
        start: "top 92%",
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.7, ease: "power3.out", stagger, overwrite: true }),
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
