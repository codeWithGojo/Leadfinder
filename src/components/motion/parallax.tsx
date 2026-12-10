"use client";
import { useRef, type ReactNode } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { cn } from "@/lib/utils";

/**
 * Pointer-driven 3D parallax. Children marked `data-depth="0.2..1"` drift by depth,
 * and the whole stage rotates slightly. Uses gsap.quickTo for 60fps without React renders.
 */
export function ParallaxStage({ children, className, strength = 22 }: { children: ReactNode; className?: string; strength?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const root = ref.current;
      if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const layers = gsap.utils.toArray<HTMLElement>("[data-depth]", root).map((el) => {
        const d = Number(el.dataset.depth ?? 0.5);
        return {
          d,
          x: gsap.quickTo(el, "x", { duration: 0.9, ease: "power3.out" }),
          y: gsap.quickTo(el, "y", { duration: 0.9, ease: "power3.out" }),
        };
      });
      const stage = root.querySelector<HTMLElement>("[data-stage]");
      const rx = stage ? gsap.quickTo(stage, "rotationX", { duration: 1, ease: "power3.out" }) : null;
      const ry = stage ? gsap.quickTo(stage, "rotationY", { duration: 1, ease: "power3.out" }) : null;

      const onMove = (e: PointerEvent) => {
        const r = root.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        layers.forEach((l) => {
          l.x(nx * strength * l.d * 2);
          l.y(ny * strength * l.d * 2);
        });
        rx?.(-ny * 6);
        ry?.(nx * 8);
      };
      const onLeave = () => {
        layers.forEach((l) => {
          l.x(0);
          l.y(0);
        });
        rx?.(0);
        ry?.(0);
      };
      root.addEventListener("pointermove", onMove);
      root.addEventListener("pointerleave", onLeave);
      return () => {
        root.removeEventListener("pointermove", onMove);
        root.removeEventListener("pointerleave", onLeave);
      };
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className={cn("relative", className)} style={{ perspective: 1400 }}>
      {children}
    </div>
  );
}
