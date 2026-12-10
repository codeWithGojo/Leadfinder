"use client";
import { CheckCircle2, Globe2, Search } from "lucide-react";
import { ScoreRing } from "@/components/motion/score-ring";
import { AnimatedNumber } from "@/components/motion/animated-number";

/** Layered, depth-mapped product preview for the landing hero (illustrative, sample values). */
export function HeroPreview() {
  return (
    <div className="relative mx-auto mt-16 max-w-5xl [transform-style:preserve-3d]" data-stage>
      <div data-depth="0.35" className="gradient-border glass relative rounded-[22px] bg-surface/70 p-4 sm:p-6">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
            <span className="ml-3">Research · Restaurants in Johannesburg</span>
          </div>
          <span className="rounded-full border border-lime/25 bg-lime/10 px-2.5 py-0.5 text-[11px] text-lime">Sample</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          {[
            ["Discovered", 148],
            ["No website", 51],
            ["Need work", 50],
            ["Audited", 79],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-line bg-white/[0.02] p-4">
              <p className="text-xs text-muted">{k}</p>
              <AnimatedNumber value={Number(v)} className="mt-1 block text-2xl font-semibold tracking-tight" />
            </div>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_220px]">
          <div className="space-y-2 rounded-2xl border border-line bg-white/[0.02] p-4 text-[13px]">
            {[
              [Search, "Found Ember Grill · Restaurant · Johannesburg", "text-info"],
              [Globe2, "Saffron Bistro: no website found across 4 sources", "text-lime"],
              [CheckCircle2, "Audited coppergrill.co.za — 41/100", "text-warn"],
            ].map(([Icon, t, c], i) => {
              const I = Icon as typeof Search;
              return (
                <div key={i} className="flex items-center gap-2.5 text-muted">
                  <I className={`h-3.5 w-3.5 ${c as string}`} />
                  <span className="truncate">{t as string}</span>
                </div>
              );
            })}
          </div>
          <div className="grid place-items-center rounded-2xl border border-line bg-white/[0.02] p-3">
            <ScoreRing score={84} size={112} label="Opportunity" />
          </div>
        </div>
      </div>
      <div data-depth="0.9" className="glass absolute -right-6 -top-16 hidden rounded-2xl bg-elev/80 px-4 py-3 text-[13px] shadow-2xl md:block">
        <p className="text-subtle">Website status</p>
        <p className="mt-0.5 font-medium text-lime">No website · high confidence</p>
      </div>
      <div data-depth="1" className="glass absolute -bottom-6 -left-6 hidden rounded-2xl bg-elev/80 px-4 py-3 text-[13px] shadow-2xl md:block">
        <p className="text-subtle">Pitch ready</p>
        <p className="mt-0.5 font-medium">WhatsApp · cites 3 verified facts</p>
      </div>
    </div>
  );
}
