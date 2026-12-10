"use client";
import type { LucideIcon } from "lucide-react";
import { TiltCard } from "@/components/motion/tilt-card";
import { Spotlight } from "@/components/motion/spotlight";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Badge, type Tone } from "@/components/ui/badge";

export function StatTile({ icon: Icon, label, value, hint, tag, tone = "neutral" }: { icon: LucideIcon; label: string; value: number; hint: string; tag?: string; tone?: Tone }) {
  return (
    <TiltCard max={5} className="rounded-[18px]">
      <Spotlight className="surface h-full p-5">
        <div className="flex items-center justify-between">
          <span className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-white/[0.03] text-muted">
            <Icon className="h-[18px] w-[18px]" />
          </span>
          {tag && <Badge tone={tone}>{tag}</Badge>}
        </div>
        <p className="mt-5 text-[13px] text-muted">{label}</p>
        <AnimatedNumber value={value} className="mt-1 block text-[28px] font-semibold leading-none tracking-[-0.03em]" />
        <p className="mt-2 text-xs text-subtle">{hint}</p>
      </Spotlight>
    </TiltCard>
  );
}
