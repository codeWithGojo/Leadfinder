"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowUpRight, MessageSquareText, Send, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import type { Business, LeadPriority, LeadStatus, OutreachEntry, SavedLead } from "@/types";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/field";
import { ConfirmDialog } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { LEAD_STATUS, WebsiteStatusBadge } from "@/components/business/badges";
import { ScoreBar } from "@/components/ui/progress";
import { timeAgo } from "@/lib/utils";

export function LeadDrawer({ lead, business, onClose, onChange, onRemoved }: { lead: SavedLead | null; business: Business | undefined; onClose: () => void; onChange: (l: SavedLead) => void; onRemoved: (id: string) => void }) {
  const toast = useToast();
  const [note, setNote] = useState("");
  const [outreach, setOutreach] = useState<{ channel: OutreachEntry["channel"]; summary: string }>({ channel: "whatsapp", summary: "" });
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!lead) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !confirm && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lead, onClose, confirm]);

  const patch = async (p: Partial<Pick<SavedLead, "status" | "priority" | "followUpAt">>) => {
    if (!lead) return;
    const before = { status: lead.status, priority: lead.priority, followUpAt: lead.followUpAt };
    try {
      onChange(await api.updateLead(lead.id, p));
      toast("success", "Lead updated", undefined, { label: "Undo", onClick: async () => onChange(await api.updateLead(lead.id, before)) });
    } catch (e) {
      toast("error", "Update failed", e instanceof Error ? e.message : undefined);
    }
  };

  return (
    <AnimatePresence>
      {lead && (
        <div className="fixed inset-0 z-[75]">
          <motion.div className="absolute inset-0 bg-scrim backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`Lead: ${business?.name ?? ""}`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-line bg-surface"
          >
            <div className="flex items-start justify-between gap-3 border-b border-line p-5">
              <div className="min-w-0">
                <p className="truncate text-lg font-medium">{business?.name ?? "Loading…"}</p>
                <p className="text-[13px] text-muted">{business?.category} · {business?.city}</p>
                {business && <div className="mt-2"><WebsiteStatusBadge status={business.website.status} /></div>}
              </div>
              <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-subtle hover:bg-fg/5 hover:text-fg"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              <div className="grid grid-cols-2 gap-3">
                <div><Label htmlFor="ld-status">Status</Label>
                  <Select id="ld-status" value={lead.status} onChange={(e) => patch({ status: e.target.value as LeadStatus })}>
                    {Object.entries(LEAD_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </Select></div>
                <div><Label htmlFor="ld-pri">Priority</Label>
                  <Select id="ld-pri" value={lead.priority} onChange={(e) => patch({ priority: e.target.value as LeadPriority })}>
                    <option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
                  </Select></div>
                <div className="col-span-2"><Label htmlFor="ld-fu">Follow-up date</Label>
                  <Input id="ld-fu" type="date" value={lead.followUpAt?.slice(0, 10) ?? ""} onChange={(e) => patch({ followUpAt: e.target.value ? new Date(e.target.value).toISOString() : null })} className="[color-scheme:dark]" /></div>
              </div>
              {business && (
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-line p-3 text-xs text-muted">
                  <div>Opportunity<ScoreBar score={business.opportunityScore} /></div>
                  <div>Presence<ScoreBar score={business.digitalPresenceScore} /></div>
                </div>
              )}
              <div className="flex gap-2">
                <Link href={`/leads/${lead.businessId}`} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line-strong text-[13px] hover:bg-fg/[0.04]">Profile <ArrowUpRight className="h-3.5 w-3.5" /></Link>
                <Link href={`/pitches?business=${lead.businessId}`} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line-strong text-[13px] hover:bg-fg/[0.04]"><MessageSquareText className="h-3.5 w-3.5" /> Pitch</Link>
              </div>

              <section>
                <p className="mb-2 text-sm font-medium">Log outreach</p>
                <p className="mb-2 text-xs text-subtle">Records contact you made yourself. Nothing is sent from here.</p>
                <div className="flex gap-2">
                  <Select aria-label="Channel" value={outreach.channel} onChange={(e) => setOutreach((o) => ({ ...o, channel: e.target.value as OutreachEntry["channel"] }))} className="w-32">
                    <option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="sms">SMS</option><option value="call">Call</option><option value="in_person">In person</option>
                  </Select>
                  <div className="flex-1"><Input aria-label="Outreach summary" value={outreach.summary} onChange={(e) => setOutreach((o) => ({ ...o, summary: e.target.value }))} placeholder="What happened?" /></div>
                  <Button
                    size="icon"
                    variant="primary"
                    aria-label="Log outreach"
                    disabled={!outreach.summary.trim()}
                    onClick={async () => {
                      const e = await api.addOutreach(lead.id, { channel: outreach.channel, summary: outreach.summary.trim() });
                      onChange({ ...lead, outreach: [e, ...lead.outreach], status: lead.status === "new" ? "contacted" : lead.status });
                      if (lead.status === "new") await api.updateLead(lead.id, { status: "contacted" });
                      setOutreach((o) => ({ ...o, summary: "" }));
                    }}
                  ><Send className="h-4 w-4" /></Button>
                </div>
              </section>

              <section>
                <p className="mb-2 text-sm font-medium">Notes</p>
                <Textarea aria-label="New note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note…" className="min-h-20" />
                <div className="mt-2 flex justify-end">
                  <Button size="sm" disabled={!note.trim()} onClick={async () => {
                    const n = await api.addLeadNote(lead.id, note.trim());
                    onChange({ ...lead, notes: [n, ...lead.notes] });
                    setNote("");
                    toast("success", "Note added");
                  }}>Add note</Button>
                </div>
              </section>

              <section>
                <p className="mb-3 text-sm font-medium">History</p>
                <ol className="space-y-3 border-l border-line pl-4">
                  {[...lead.notes.map((n) => ({ id: n.id, at: n.at, kind: "Note", text: n.body })), ...lead.outreach.map((o) => ({ id: o.id, at: o.at, kind: o.channel.replace("_", " "), text: o.summary })), { id: "created", at: lead.createdAt, kind: "Saved", text: "Lead created" }]
                    .sort((a, b) => b.at.localeCompare(a.at))
                    .map((x) => (
                      <li key={x.id} className="relative">
                        <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full border border-line-strong bg-elev-2" />
                        <p className="text-[11px] uppercase tracking-wider text-subtle">{x.kind} · {timeAgo(x.at)}</p>
                        <p className="text-[13px]">{x.text}</p>
                      </li>
                    ))}
                </ol>
              </section>
            </div>
            <div className="border-t border-line p-4">
              <Button variant="danger" className="w-full" onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" /> Remove lead</Button>
            </div>
          </motion.aside>
          <ConfirmDialog
            open={confirm}
            onClose={() => setConfirm(false)}
            title="Remove this lead?"
            body="Its notes and outreach history will be deleted. The business stays in your directory."
            confirmLabel="Remove lead"
            onConfirm={async () => {
              await api.removeLead(lead.id);
              onRemoved(lead.id);
              toast("success", "Lead removed");
            }}
          />
        </div>
      )}
    </AnimatePresence>
  );
}
