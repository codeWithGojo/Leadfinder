"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import {
  ArrowDown, ArrowUp, Bookmark, BookmarkCheck, Building2, ChevronLeft, ChevronRight, ClipboardCopy, Download, Filter, MoreHorizontal, NotebookPen, Phone, RotateCcw, Search, Star, Trash2, X, ExternalLink, FileSpreadsheet, Tags,
} from "lucide-react";
import { api } from "@/lib/api";
import { useQuery } from "@/hooks/use-query";
import { useLeadFilters } from "@/hooks/use-lead-filters";
import type { Business, LeadFilters, LeadStatus } from "@/types";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label, Select } from "@/components/ui/field";
import { Tabs } from "@/components/ui/tabs";
import { ScoreBar } from "@/components/ui/progress";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Dropdown } from "@/components/ui/dropdown";
import { useToast } from "@/components/ui/toast";
import { ConfidenceBadge, LEAD_STATUS, WebsiteStatusBadge } from "@/components/business/badges";
import { WhyThisLead } from "@/components/business/why-this-lead";
import { ConfirmDialog } from "@/components/ui/confirm";
import { FilterPresets } from "./filter-presets";
import { NoteModal } from "./note-modal";
import { cn, downloadCsv, fmtDate, toTsv } from "@/lib/utils";

const COLS: { key: LeadFilters["sort"] | null; label: string; className?: string }[] = [
  { key: "name", label: "Business" },
  { key: null, label: "Website" },
  { key: "rating", label: "Rating", className: "hidden xl:table-cell" },
  { key: "presence", label: "Presence" },
  { key: "opportunity", label: "Opportunity" },
  { key: null, label: "Confidence", className: "hidden 2xl:table-cell" },
  { key: "recent", label: "Investigated", className: "hidden xl:table-cell" },
];

function toRows(items: Business[]) {
  return [
    ["Name", "Category", "City", "Country", "Phone", "Email", "Google rating", "Website status", "Website URL", "Digital presence", "Opportunity", "Confidence", "Last investigated"],
    ...items.map((b) => [b.name, b.category, b.city, b.country, b.phone, b.email, b.googleRating, b.website.status, b.website.url, b.digitalPresenceScore, b.opportunityScore, b.researchConfidence, b.lastInvestigatedAt]),
  ];
}

export function LeadsDirectory() {
  const { filters, update, reset } = useLeadFilters();
  const toast = useToast();
  const key = JSON.stringify(filters);
  const list = useQuery(`leads:${key}`, () => api.listBusinesses(filters));
  const facets = useQuery("facets", () => api.getFacets());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [q, setQ] = useState(filters.q);
  const [showFilters, setShowFilters] = useState(false);
  const [noteFor, setNoteFor] = useState<Business | null>(null);
  const [exporting, setExporting] = useState(false);
  const [why, setWhy] = useState<Business | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // debounce search into the URL
  useEffect(() => {
    if (q === filters.q) return;
    const t = setTimeout(() => update({ q }), 300);
    return () => clearTimeout(t);
  }, [q, filters.q, update]);

  const items = list.data?.items ?? [];
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1;
  const allOnPage = items.length > 0 && items.every((b) => selected.has(b.id));
  const someOnPage = items.some((b) => selected.has(b.id));
  const activeFilterCount = [filters.country, filters.city, filters.category, filters.confidence, filters.leadStatus, filters.minOpportunity, filters.minPresence].filter(Boolean).length;

  const toggleSave = async (b: Business) => {
    list.setData((d) => d && { ...d, items: d.items.map((x) => (x.id === b.id ? { ...x, saved: !b.saved } : x)) });
    try {
      await api.setSaved(b.id, !b.saved);
      toast("success", b.saved ? "Removed from saved leads" : "Saved to leads", b.name, {
        label: "Undo",
        onClick: async () => {
          await api.setSaved(b.id, b.saved);
          void list.refetch();
        },
      });
    } catch (e) {
      list.setData((d) => d && { ...d, items: d.items.map((x) => (x.id === b.id ? { ...x, saved: b.saved } : x)) });
      toast("error", "Could not update lead", e instanceof Error ? e.message : undefined);
    }
  };

  const exportCsv = async (onlySelected: boolean, format: "excel" | "sheets" | "clipboard" = "excel") => {
    setExporting(true);
    try {
      const all = await api.listBusinesses({ ...filters, page: 1, pageSize: 10_000 });
      const rows = onlySelected ? all.items.filter((b) => selected.has(b.id)) : all.items;
      if (format === "clipboard") {
        await navigator.clipboard.writeText(toTsv(toRows(rows)));
        toast("success", `Copied ${rows.length} rows`, "Paste into cell A1 of a Google Sheet.");
        return;
      }
      downloadCsv(`locallead-businesses-${new Date().toISOString().slice(0, 10)}${format === "sheets" ? "-sheets" : ""}.csv`, toRows(rows), format);
      toast("success", `Exported ${rows.length} businesses`, format === "sheets" ? "In Google Sheets: File → Import → Upload." : undefined);
    } catch (e) {
      toast("error", "Export failed", e instanceof Error ? e.message : undefined);
    } finally {
      setExporting(false);
    }
  };

  const saveSelected = async () => {
    const ids = [...selected];
    await Promise.all(ids.map((id) => api.setSaved(id, true)));
    toast("success", `Saved ${ids.length} leads`);
    setSelected(new Set());
    void list.refetch();
  };

  const setStatusSelected = async (status: LeadStatus) => {
    const ids = [...selected];
    try {
      await api.bulkSetLeadStatus(ids, status);
      toast("success", `${ids.length} leads set to ${LEAD_STATUS[status].label}`, "They're in your saved leads pipeline.");
      setSelected(new Set());
      void list.refetch();
    } catch (e) {
      toast("error", "Couldn't update status", e instanceof Error ? e.message : undefined);
    }
  };

  const deleteSelected = async () => {
    const ids = [...selected];
    await api.dismissBusinesses(ids);
    setSelected(new Set());
    void list.refetch();
    toast("info", `Removed ${ids.length} from your results`, undefined, {
      label: "Undo",
      onClick: async () => {
        await api.restoreBusinesses(ids);
        void list.refetch();
      },
    });
  };

  const exportMenu = (onlySelected: boolean) => [
    { label: "CSV (Excel)", icon: <Download />, onSelect: () => void exportCsv(onlySelected, "excel") },
    { label: "CSV for Google Sheets", icon: <FileSpreadsheet />, onSelect: () => void exportCsv(onlySelected, "sheets") },
    { label: "Copy for Google Sheets", icon: <ClipboardCopy />, onSelect: () => void exportCsv(onlySelected, "clipboard") },
  ];

  const sortBy = (k: LeadFilters["sort"]) => update({ sort: k, dir: filters.sort === k && filters.dir === "desc" ? "asc" : "desc" });

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        title="Businesses"
        description="Every business your research has discovered, with verified website status and evidence."
        actions={
          <Dropdown
            label="Export businesses"
            trigger={<span className={cn("inline-flex h-10 items-center gap-2 rounded-xl border border-line-strong px-4 text-sm font-medium transition-colors hover:bg-fg/[0.03] max-sm:h-11", (!list.data?.total || exporting) && "pointer-events-none opacity-50")}><Download className="h-4 w-4" /> Export</span>}
            items={exportMenu(false)}
          />
        }
      />

      {filters.jobId && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-brand/20 bg-brand/[0.06] px-4 py-2.5 text-[13px]">
          <span className="text-brand">Showing results from one research job.</span>
          <button onClick={() => update({ jobId: "" })} className="inline-flex items-center gap-1 text-muted hover:text-fg"><X className="h-3.5 w-3.5" /> Show all</button>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center">
          <div className="lg:w-80">
            <Input icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, category, city, phone" aria-label="Search businesses" />
          </div>
          <div className="overflow-x-auto">
            <Tabs
              value={filters.websiteStatus || "all"}
              onChange={(v) => update({ websiteStatus: v === "all" ? "" : (v as LeadFilters["websiteStatus"]) })}
              items={[
                { value: "all", label: "All" },
                { value: "no_website", label: "No website" },
                { value: "needs_improvement", label: "Needs work" },
                { value: "good", label: "Good" },
                { value: "needs_verification", label: "Unverified" },
              ]}
            />
          </div>
          <div className="flex flex-wrap gap-2 lg:ml-auto">
            <FilterPresets filters={filters} onApply={(f) => { setQ(f.q); update(f); }} />
            <Button variant={showFilters ? "secondary" : "outline"} size="md" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
              <Filter className="h-4 w-4" /> Filters
              {activeFilterCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] text-accent-fg">{activeFilterCount}</span>}
            </Button>
            {(activeFilterCount > 0 || filters.q || filters.websiteStatus) && (
              <Button variant="ghost" onClick={() => { setQ(""); reset(); }} aria-label="Reset filters"><RotateCcw className="h-4 w-4" /></Button>
            )}
          </div>
        </div>

        <AnimatePresence initial={false}>
          {showFilters && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden border-b border-line">
              <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
                <div><Label htmlFor="f-country">Country</Label>
                  <Select id="f-country" value={filters.country} onChange={(e) => update({ country: e.target.value })}>
                    <option value="">All countries</option>{facets.data?.countries.map((c) => <option key={c}>{c}</option>)}
                  </Select></div>
                <div><Label htmlFor="f-city">City</Label>
                  <Select id="f-city" value={filters.city} onChange={(e) => update({ city: e.target.value })}>
                    <option value="">All cities</option>{facets.data?.cities.map((c) => <option key={c}>{c}</option>)}
                  </Select></div>
                <div><Label htmlFor="f-cat">Category</Label>
                  <Select id="f-cat" value={filters.category} onChange={(e) => update({ category: e.target.value })}>
                    <option value="">All categories</option>{facets.data?.categories.map((c) => <option key={c}>{c}</option>)}
                  </Select></div>
                <div><Label htmlFor="f-pipe">Pipeline status</Label>
                  <Select id="f-pipe" value={filters.leadStatus} onChange={(e) => update({ leadStatus: e.target.value as LeadFilters["leadStatus"] })}>
                    <option value="">Any</option><option value="unsaved">Not saved yet</option>
                    {(Object.keys(LEAD_STATUS) as LeadStatus[]).map((k) => <option key={k} value={k}>{LEAD_STATUS[k].label}</option>)}
                  </Select></div>
                <div><Label htmlFor="f-conf">Research confidence</Label>
                  <Select id="f-conf" value={filters.confidence} onChange={(e) => update({ confidence: e.target.value as LeadFilters["confidence"] })}>
                    <option value="">Any</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
                  </Select></div>
                <RangeFilter key={`o${filters.minOpportunity}`} id="f-opp" label="Min. opportunity" value={filters.minOpportunity} onChange={(v) => update({ minOpportunity: v })} />
                <RangeFilter key={`p${filters.minPresence}`} id="f-pres" label="Min. digital presence" value={filters.minPresence} onChange={(v) => update({ minPresence: v })} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {selected.size > 0 && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="flex flex-wrap items-center gap-2 border-b border-line bg-brand/[0.05] px-4 py-2.5">
              <span className="text-[13px]"><span className="tabular font-medium text-brand">{selected.size}</span> selected</span>
              <Button size="sm" variant="primary" onClick={saveSelected}><Bookmark className="h-3.5 w-3.5" /> Save</Button>
              <Dropdown
                label="Set pipeline status"
                align="start"
                trigger={<span className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-line-strong px-3 text-[13px] font-medium hover:bg-fg/[0.03] max-sm:h-11"><Tags className="h-3.5 w-3.5" /> Set status</span>}
                items={(Object.keys(LEAD_STATUS) as LeadStatus[]).map((k) => ({ label: LEAD_STATUS[k].label, onSelect: () => void setStatusSelected(k) }))}
              />
              <Dropdown
                label="Export selected"
                align="start"
                trigger={<span className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-line-strong px-3 text-[13px] font-medium hover:bg-fg/[0.03] max-sm:h-11"><Download className="h-3.5 w-3.5" /> Export</span>}
                items={exportMenu(true)}
              />
              <Button size="sm" variant="danger" onClick={() => setConfirmDelete(true)}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
            </motion.div>
          )}
        </AnimatePresence>

        {list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : list.loading && !list.data ? <SkeletonRows rows={8} className="p-5" /> : items.length === 0 ? (
          <EmptyState icon={<Building2 />} title="No businesses match these filters" body="Try widening the location or lowering the score thresholds." action={<Button size="sm" variant="outline" onClick={() => { setQ(""); reset(); }}>Reset filters</Button>} />
        ) : (
          <div className={cn("transition-opacity", list.loading && "opacity-60")}>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs text-subtle">
                    <th className="w-10 py-3 pl-4"><Checkbox label="Select all on page" checked={allOnPage} indeterminate={!allOnPage && someOnPage} onChange={(v) => setSelected((s) => { const n = new Set(s); items.forEach((b) => (v ? n.add(b.id) : n.delete(b.id))); return n; })} /></th>
                    {COLS.map((c) => (
                      <th key={c.label} className={cn("px-3 py-3 font-medium", c.className)} aria-sort={c.key && filters.sort === c.key ? (filters.dir === "asc" ? "ascending" : "descending") : undefined}>
                        {c.key ? (
                          <button onClick={() => sortBy(c.key!)} className={cn("inline-flex items-center gap-1 hover:text-fg", filters.sort === c.key && "text-fg")}>
                            {c.label}
                            {filters.sort === c.key && (filters.dir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                          </button>
                        ) : c.label}
                      </th>
                    ))}
                    <th className="w-24 px-3" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((b) => (
                    <tr key={b.id} className={cn("group border-b border-line/60 transition-colors last:border-0 hover:bg-fg/[0.02]", selected.has(b.id) && "bg-brand/[0.03]")}>
                      <td className="py-3 pl-4"><Checkbox label={`Select ${b.name}`} checked={selected.has(b.id)} onChange={(v) => setSelected((s) => { const n = new Set(s); if (v) n.add(b.id); else n.delete(b.id); return n; })} /></td>
                      <td className="max-w-[260px] px-3 py-3">
                        <Link href={`/leads/${b.id}`} className="block">
                          <span className="block truncate font-medium transition-colors group-hover:text-brand">{b.name}</span>
                          <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-subtle">
                            {b.category} · {b.city}, {b.country}
                          </span>
                          {b.phone && <span className="mt-0.5 flex items-center gap-1 text-xs text-subtle"><Phone className="h-3 w-3" />{b.phone}</span>}
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        <WebsiteStatusBadge status={b.website.status} />
                        <p className="mt-1 max-w-[200px] truncate text-xs text-subtle">
                          {b.website.url ? <a href={b.website.url} target="_blank" rel="noreferrer noopener" className="hover:text-fg">{b.website.url.replace("https://", "")}</a> : `${b.website.evidence.length} sources checked`}
                        </p>
                      </td>
                      <td className="hidden px-3 py-3 xl:table-cell">{b.googleRating ? <span className="tabular inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-warn text-warn" />{b.googleRating}<span className="text-xs text-subtle">({b.reviewCount})</span></span> : <span className="text-subtle">—</span>}</td>
                      <td className="px-3 py-3"><ScoreBar score={b.digitalPresenceScore} /></td>
                      <td className="px-3 py-3"><ScoreButton b={b} onClick={() => setWhy(b)} /></td>
                      <td className="hidden px-3 py-3 2xl:table-cell"><ConfidenceBadge value={b.researchConfidence} /></td>
                      <td className="hidden px-3 py-3 text-xs text-muted xl:table-cell">{fmtDate(b.lastInvestigatedAt)}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => toggleSave(b)} aria-label={b.saved ? `Unsave ${b.name}` : `Save ${b.name}`} aria-pressed={b.saved} className={cn("grid h-9 w-9 place-items-center rounded-lg transition-[transform,color,background-color] duration-150 hover:bg-fg/5 active:scale-90", b.saved ? "text-brand" : "text-subtle hover:text-fg")}>
                            {b.saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                          </button>
                          <RowMenu b={b} onNote={() => setNoteFor(b)} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="divide-y divide-line md:hidden">
              {items.map((b) => (
                <li key={b.id} className="flex gap-3 p-4">
                  <Checkbox label={`Select ${b.name}`} checked={selected.has(b.id)} onChange={(v) => setSelected((s) => { const n = new Set(s); if (v) n.add(b.id); else n.delete(b.id); return n; })} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/leads/${b.id}`} className="flex min-h-11 items-center font-medium">{b.name}</Link>
                    <p className="text-xs text-subtle">{b.category} · {b.city}</p>
                    <div className="mt-2"><WebsiteStatusBadge status={b.website.status} /></div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted">
                      <div>Presence<ScoreBar score={b.digitalPresenceScore} /></div>
                      <div>Opportunity<ScoreButton b={b} onClick={() => setWhy(b)} /></div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <button onClick={() => toggleSave(b)} aria-label={b.saved ? `Unsave ${b.name}` : `Save ${b.name}`} className={cn("grid h-11 w-11 place-items-center rounded-lg", b.saved ? "text-brand" : "text-subtle")}>{b.saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}</button>
                    <RowMenu b={b} onNote={() => setNoteFor(b)} />
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px] text-muted sm:flex-row">
              <span className="tabular">
                {(filters.page - 1) * filters.pageSize + 1}–{Math.min(filters.page * filters.pageSize, list.data!.total)} of {list.data!.total}
              </span>
              <div className="flex items-center gap-1">
                <Button size="sm" variant="ghost" disabled={filters.page <= 1} onClick={() => update({ page: filters.page - 1 })} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></Button>
                <span className="tabular px-2">Page {filters.page} of {pages}</span>
                <Button size="sm" variant="ghost" disabled={filters.page >= pages} onClick={() => update({ page: filters.page + 1 })} aria-label="Next page"><ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      <NoteModal business={noteFor} onClose={() => setNoteFor(null)} onSaved={() => void list.refetch()} />
      <WhyThisLead business={why} onClose={() => setWhy(null)} />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={deleteSelected}
        title={`Remove ${selected.size} businesses?`}
        body="They'll be hidden from your results and exports. Saved leads are kept. You can undo straight after."
        confirmLabel="Remove"
      />
    </div>
  );
}

/** Opportunity score as a button: opens the "Why this lead" breakdown. */
function ScoreButton({ b, onClick }: { b: Business; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`Opportunity ${b.opportunityScore ?? "unknown"} for ${b.name}. Show why.`} title="Why this score?" className="-mx-1.5 block w-[calc(100%+12px)] min-w-24 rounded-lg px-1.5 py-1 text-left max-md:min-h-11 transition-colors duration-150 hover:bg-fg/[0.04]">
      <ScoreBar score={b.opportunityScore} />
    </button>
  );
}

function RowMenu({ b, onNote }: { b: Business; onNote: () => void }) {
  const router = useRouter();
  return (
    <Dropdown
      label={`Actions for ${b.name}`}
      trigger={<span className="grid h-9 w-9 place-items-center rounded-lg text-subtle transition-colors hover:bg-fg/5 hover:text-fg max-md:h-11 max-md:w-11"><MoreHorizontal className="h-4 w-4" /></span>}
      items={[
        { label: "Open profile", icon: <ExternalLink />, onSelect: () => router.push(`/leads/${b.id}`) },
        { label: "Add note", icon: <NotebookPen />, onSelect: onNote },
        { label: "Draft a pitch", icon: <Phone />, onSelect: () => router.push(`/pitches?business=${b.id}`) },
        ...(b.website.url ? [{ label: "View audit", icon: <Search />, onSelect: () => router.push(`/leads/${b.id}/audit`) }] : []),
      ]}
    />
  );
}

function RangeFilter({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (v: number) => void }) {
  const [v, setV] = useState(value);
  return (
    <div>
      <Label htmlFor={id} hint={<span className="tabular text-fg">{v}+</span>}>{label}</Label>
      <input
        id={id}
        type="range"
        min={0}
        max={95}
        step={5}
        value={v}
        onChange={(e) => setV(Number(e.target.value))}
        onPointerUp={() => onChange(v)}
        onKeyUp={() => onChange(v)}
        className="mt-3 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-fg/10 accent-[var(--color-brand)]"
      />
    </div>
  );
}
