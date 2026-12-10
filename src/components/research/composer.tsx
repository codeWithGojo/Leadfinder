"use client";
import { LOCATION_SUGGESTIONS, POPULAR_AFRICA } from "@/config/regions";
import { useState } from "react";
import { ArrowUp, MapPin, SlidersHorizontal, Tag } from "lucide-react";
import type { ResearchSettings } from "@/types";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Switch } from "@/components/ui/field";
import { Tabs } from "@/components/ui/tabs";
import { SUGGESTIONS } from "@/components/dashboard/quick-start";
import { cn } from "@/lib/utils";

export function Composer({
  initial,
  categories,
  onStart,
  busy,
  compact,
}: {
  initial?: string;
  categories: string[];
  onStart: (s: ResearchSettings) => Promise<void>;
  busy: boolean;
  compact?: boolean;
}) {
  const [objective, setObjective] = useState(initial ?? "");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState("");
  const [targetCount, setTargetCount] = useState(50);
  const [depth, setDepth] = useState<ResearchSettings["depth"]>("standard");
  const [runAudits, setRunAudits] = useState(true);
  const [showSettings, setShowSettings] = useState(!compact);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (objective.trim().length < 10) return setError("Describe your objective in a bit more detail (at least 10 characters).");
    setError(null);
    await onStart({ objective: objective.trim(), location: location.trim(), category, targetCount, depth, runAudits });
    setObjective("");
  };

  return (
    <div className="gradient-border rounded-[20px]">
      <div className="glass rounded-[20px] bg-surface/85 p-3">
        <label htmlFor="objective" className="sr-only">Research objective</label>
        <textarea
          id="objective"
          rows={compact ? 2 : 3}
          value={objective}
          onChange={(e) => setObjective(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void submit();
          }}
          placeholder="e.g. Find 100 hotels in Accra with no website or outdated websites, and audit the ones that have a site."
          className="w-full resize-none bg-transparent px-2 py-1.5 text-[15px] leading-relaxed placeholder:text-subtle focus:outline-none"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "objective-err" : undefined}
        />
        {error && <p id="objective-err" className="px-2 pb-2 text-[13px] text-danger">{error}</p>}

        {showSettings && (
          <div className="grid gap-3 border-t border-line px-2 pb-1 pt-3 sm:grid-cols-2 2xl:grid-cols-4">
            <div>
              <Label htmlFor="loc">Location</Label>
              <Input id="loc" icon={<MapPin />} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, country" list="loc-suggestions" autoComplete="off" />
              <datalist id="loc-suggestions">
                {LOCATION_SUGGESTIONS.map((l) => <option key={l} value={l} />)}
              </datalist>
              <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Popular African cities">
                {POPULAR_AFRICA.map((l) => (
                  <button key={l} type="button" onClick={() => setLocation(l)} aria-pressed={location === l} className={cn("min-h-8 rounded-full border px-2.5 text-[11px] max-sm:min-h-11 max-sm:px-3.5 max-sm:text-xs transition-colors duration-150", location === l ? "border-brand/40 bg-brand/10 text-brand" : "border-line text-muted hover:text-fg")}>
                    {l.split(",")[0]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label htmlFor="cat">Category</Label>
              <Select id="cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Any category</option>
                {categories.map((c) => <option key={c}>{c}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="count">Target businesses</Label>
              <Select id="count" value={targetCount} onChange={(e) => setTargetCount(Number(e.target.value))}>
                {[25, 50, 100, 200].map((n) => <option key={n} value={n}>{n}</option>)}
              </Select>
            </div>
            <div>
              <Label>Research depth</Label>
              <Tabs
                value={depth}
                onChange={setDepth}
                className="flex w-full [&>button]:flex-1"
                items={[{ value: "quick", label: "Quick" }, { value: "standard", label: "Standard" }, { value: "deep", label: "Deep" }]}
              />
            </div>
          </div>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-2 px-1">
          <button type="button" onClick={() => setShowSettings((s) => !s)} aria-expanded={showSettings} className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-muted max-sm:h-11 transition-colors hover:bg-fg/5 hover:text-fg", showSettings && "text-fg")}>
            <SlidersHorizontal className="h-3.5 w-3.5" /> Settings
          </button>
          <span className="flex items-center gap-2 text-[13px] text-muted">
            <Switch checked={runAudits} onChange={setRunAudits} label="Audit websites found" /> Audit websites
          </span>
          <span className="ml-auto hidden text-[11px] text-subtle sm:block">Ctrl + Enter</span>
          <Button variant="primary" onClick={() => void submit()} loading={busy} magnetic>
            Start research <ArrowUp className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {!compact && (
        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => setObjective(s)} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-fg/[0.02] px-3 py-1.5 text-xs text-muted transition-[transform,color,border-color] duration-150 hover:-translate-y-0.5 max-sm:min-h-11 hover:border-brand/30 hover:text-fg">
              <Tag className="h-3 w-3" /> {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
