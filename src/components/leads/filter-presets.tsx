"use client";
import { BookmarkPlus, Check, SlidersHorizontal, Trash2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import type { LeadFilters } from "@/types";
import { DEFAULT_FILTERS } from "@/hooks/use-lead-filters";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";

/**
 * Saved filter presets. A UI preference, so it lives in this browser's
 * localStorage (not business data); move to the account API when one exists.
 */
interface Preset { id: string; name: string; filters: Partial<LeadFilters> }
const KEY = "ll.filterPresets.v1";
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: Preset[] } = { raw: null, value: [] };

function read(): Preset[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (raw !== cache.raw) {
    try { cache = { raw, value: raw ? (JSON.parse(raw) as Preset[]) : [] }; } catch { cache = { raw, value: [] }; }
  }
  return cache.value;
}
function write(v: Preset[]) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage blocked */ }
  listeners.forEach((l) => l());
}
const EMPTY: Preset[] = [];
const subscribe = (cb: () => void) => { listeners.add(cb); return () => listeners.delete(cb); };

const KEYS: (keyof LeadFilters)[] = ["q", "country", "city", "category", "websiteStatus", "minOpportunity", "minPresence", "confidence", "leadStatus", "sort", "dir"];
const pickFilters = (f: LeadFilters) => Object.fromEntries(KEYS.filter((k) => f[k] !== DEFAULT_FILTERS[k]).map((k) => [k, f[k]])) as Partial<LeadFilters>;

export function FilterPresets({ filters, onApply }: { filters: LeadFilters; onApply: (f: LeadFilters) => void }) {
  const presets = useSyncExternalStore(subscribe, read, () => EMPTY);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const current = JSON.stringify(pickFilters(filters));

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <SlidersHorizontal className="h-4 w-4" /> Presets{presets.length ? <span className="tabular text-xs text-subtle">{presets.length}</span> : null}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Filter presets" description="Save the current search and filters to reuse later.">
        {presets.length > 0 ? (
          <ul className="mb-5 divide-y divide-line rounded-xl border border-line">
            {presets.map((p) => {
              const active = JSON.stringify(p.filters) === current;
              return (
                <li key={p.id} className="flex items-center gap-2 px-3 py-1.5">
                  <button type="button" className="flex min-h-10 flex-1 items-center gap-2 text-left text-sm" onClick={() => { onApply({ ...DEFAULT_FILTERS, ...p.filters, jobId: filters.jobId }); setOpen(false); }}>
                    {active ? <Check className="h-4 w-4 text-brand" aria-hidden /> : <span className="w-4" />}
                    <span className="font-medium">{p.name}</span>
                    <span className="truncate text-xs text-subtle">{Object.keys(p.filters).length} filters</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete preset ${p.name}`}
                    className="grid h-10 w-10 place-items-center rounded-lg text-subtle hover:bg-danger/10 hover:text-danger"
                    onClick={() => {
                      const prev = read();
                      write(prev.filter((x) => x.id !== p.id));
                      toast("info", `Deleted “${p.name}”`, undefined, { label: "Undo", onClick: () => write(prev) });
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mb-5 text-sm text-muted">No presets yet. Set up filters on the table, then save them here.</p>
        )}
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            write([...read(), { id: `p_${Date.now().toString(36)}`, name: name.trim(), filters: pickFilters(filters) }]);
            toast("success", "Preset saved", name.trim());
            setName("");
          }}
        >
          <div className="flex-1">
            <Label htmlFor="preset-name">Save current filters as</Label>
            <Input id="preset-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Lagos restaurants, no website" />
          </div>
          <Button type="submit" variant="primary" disabled={!name.trim() || current === "{}"}><BookmarkPlus className="h-4 w-4" /> Save</Button>
        </form>
        {current === "{}" && <p className="mt-2 text-xs text-subtle">Apply at least one filter first.</p>}
      </Modal>
    </>
  );
}
