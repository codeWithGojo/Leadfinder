"use client";
import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";

/**
 * Counts up from 0 to `value` on load if visible, otherwise when scrolled into
 * view. The server renders the final value, so crawlers, no-JS visitors and
 * reduced-motion users always see the real number (never a stuck 0).
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  duration = 1.2,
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

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fmt = (n: number) =>
      `${prefix}${new Intl.NumberFormat("en", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n)}${suffix}`;
    el.textContent = fmt(value);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") return;

    const o = { v: 0 };
    let tween: gsap.core.Tween | null = null;
    // Fires straight away if already visible (count on load); otherwise just before it scrolls in.
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        tween = gsap.to(o, { v: value, duration, ease: "expo.out", onUpdate: () => (el.textContent = fmt(o.v)) });
      },
      { threshold: 0, rootMargin: "0px 0px 8% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      tween?.kill();
      el.textContent = fmt(value);
    };
  }, [value, decimals, prefix, suffix, duration]);

  const final = `${prefix}${new Intl.NumberFormat("en", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value)}${suffix}`;
  return (
    <span ref={ref} className={`tabular ${className ?? ""}`} aria-label={final}>
      {final}
    </span>
  );
}
