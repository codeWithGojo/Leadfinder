"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowUp, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export const SUGGESTIONS = [
  "Find 100 restaurants in Johannesburg without a website",
  "Hotels in Accra with outdated websites",
  "Dental clinics in Nairobi with poor mobile sites",
  "Salons in Lagos that only use Instagram",
];

export function QuickStart() {
  const router = useRouter();
  const [v, setV] = useState("");
  const go = (text: string) => router.push(`/research?objective=${encodeURIComponent(text)}`);
  return (
    <div className="gradient-border rounded-[20px]">
      <form
        className="glass relative rounded-[20px] bg-surface/80 p-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (v.trim()) go(v.trim());
        }}
      >
        <div className="flex items-center gap-3 px-3 pt-2">
          <Sparkles className="h-4 w-4 shrink-0 text-lime" />
          <label htmlFor="qs" className="sr-only">Describe a research objective</label>
          <input
            id="qs"
            value={v}
            onChange={(e) => setV(e.target.value)}
            placeholder="Describe who you want to find…"
            className="h-11 flex-1 bg-transparent text-[15px] placeholder:text-subtle focus:outline-none"
          />
          <Button type="submit" variant="primary" size="icon" aria-label="Start research" disabled={!v.trim()} className="rounded-full">
            <ArrowUp className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex flex-wrap gap-2 px-3 pb-2 pt-3">
          {SUGGESTIONS.slice(0, 3).map((s) => (
            <button key={s} type="button" onClick={() => go(s)} className="rounded-full border border-line px-3 py-1 text-xs text-muted transition-all hover:-translate-y-0.5 hover:border-lime/30 hover:text-fg">
              {s}
            </button>
          ))}
        </div>
      </form>
    </div>
  );
}
