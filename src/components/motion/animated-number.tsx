"use client";
import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";

/** Counts up from 0 when scrolled into view (GSAP). Uses tabular figures so width never jitters. */
export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  duration = 1.4,
  className,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const fmt = (n: number) =>
    `${prefix}${new Intl.NumberFormat("en", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n)}${suffix}`;

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        el.textContent = fmt(value);
        return;
      }
      const o = { v: 0 };
      gsap.to(o, {
        v: value,
        duration,
        ease: "expo.out",
        scrollTrigger: { trigger: el, start: "top 95%", once: true },
        onUpdate: () => {
          el.textContent = fmt(o.v);
        },
      });
    },
    { dependencies: [value], scope: ref },
  );

  return (
    <span ref={ref} className={`tabular ${className ?? ""}`} aria-label={fmt(value)}>
      {fmt(0)}
    </span>
  );
}
