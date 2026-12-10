import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Tone = "lime" | "warn" | "danger" | "info" | "violet" | "neutral";
const tones: Record<Tone, string> = {
  lime: "bg-lime/10 text-lime border-lime/20",
  warn: "bg-warn/10 text-warn border-warn/20",
  danger: "bg-danger/10 text-danger border-danger/20",
  info: "bg-info/10 text-info border-info/20",
  violet: "bg-violet/10 text-violet border-violet/20",
  neutral: "bg-white/[0.04] text-muted border-line",
};

export function Badge({ tone = "neutral", children, dot, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-medium", tones[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
