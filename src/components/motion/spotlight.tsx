"use client";
import type { HTMLAttributes, PointerEvent } from "react";
import { cn } from "@/lib/utils";

/** Card surface with a cursor-following lime spotlight (CSS vars, no re-renders). */
export function Spotlight({ className, children, onPointerMove, onPointerLeave, ...rest }: HTMLAttributes<HTMLDivElement>) {
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
    el.style.setProperty("--spot-o", "1");
    onPointerMove?.(e);
  };
  const leave = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty("--spot-o", "0");
    onPointerLeave?.(e);
  };
  return (
    <div onPointerMove={move} onPointerLeave={leave} className={cn("spotlight", className)} {...rest}>
      {children}
    </div>
  );
}
