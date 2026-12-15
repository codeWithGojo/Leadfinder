"use client";
import { markOnboarding } from "@/lib/onboarding";
import { AnimatePresence, motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Check, Copy, Info, Mail, MessageCircle, MessageSquareText, RotateCcw, Save, Send, Wand2 } from "lucide-react";
import { api } from "@/lib/api";
import { useQuery } from "@/hooks/use-query";
import { useSampleData } from "@/hooks/use-sample-data";
import { DEFAULT_FILTERS } from "@/hooks/use-lead-filters";
import { PITCH_SERVICES, PLACEHOLDERS } from "@/config/pitch-templates";
import { smsLink, waLink } from "@/lib/pitch";
import type { PitchChannel, PitchService, PitchSet, PitchTemplate, PitchTone } from "@/types";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/field";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { Tabs } from "@/components/ui/tabs";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { ConfirmDialog } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { WebsiteStatusBadge } from "@/components/business/badges";
import { cn } from "@/lib/utils";

const LEGACY_KIND: Record<string, PitchService> = { proposal: "redesign", email: "redesign", whatsapp: "new_website" };
const CHANNELS: { id: PitchChannel; label: string; icon: typeof Mail }[] = [
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
  { id: "email", label: "Email", icon: Mail },
  { id: "sms", label: "SMS", icon: MessageSquareText },
];

function useCopy() {
  const toast = useToast();
  const [copied, setCopied] = useState<string | null>(null);
  return {
    copied,
    copy: async (key: string, text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(key);
        toast("success", "Copied to clipboard");
        setTimeout(() => setCopied(null), 1600);
      } catch {
        toast("error", "Couldn't copy", "Your browser blocked clipboard access. Select the text and copy it manually.");
      }
    },
  };
}

export function PitchGenerator() {
  const sp = useSearchParams();
  const initialService = (sp.get("service") as PitchService) || LEGACY_KIND[sp.get("kind") ?? ""] || "new_website";
  const [tab, setTab] = useState<"drafts" | "templates">("drafts");
  const [service, setService] = useState<PitchService>(initialService);

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader
        title="Pitch generator"
        description="WhatsApp, email and SMS drafts built from each business's verified research. You edit and send them yourself. Nothing is sent automatically."
        actions={<Tabs value={tab} onChange={setTab} items={[{ value: "drafts", label: "Drafts" }, { value: "templates", label: "Templates" }]} />}
      />
      {tab === "drafts" ? <Drafts service={service} setService={setService} /> : <TemplateEditor service={service} setService={setService} />}
    </div>
  );
}

function ServicePicker({ value, onChange }: { value: PitchService; onChange: (s: PitchService) => void }) {
  return (
    <div role="radiogroup" aria-label="Service to pitch" className="grid grid-cols-2 gap-2">
      {PITCH_SERVICES.map((s) => (
        <button
          key={s.id}
          type="button"
          role="radio"
          aria-checked={value === s.id}
          onClick={() => onChange(s.id)}
          className={cn(
            "min-h-11 rounded-xl border px-3 py-2.5 text-left text-[13px] font-medium transition-colors duration-150",
            value === s.id ? "border-brand/50 bg-brand/[0.08] text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg",
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

function Drafts({ service, setService }: { service: PitchService; setService: (s: PitchService) => void }) {
  const sp = useSearchParams();
  const toast = useToast();
  const sample = useSampleData();
  const { copied, copy } = useCopy();
  const [chosenId, setBusinessId] = useState(sp.get("business") ?? "");
  const [tone, setTone] = useState<PitchTone>("friendly");
  const [set, setSet] = useState<PitchSet | null>(null);
  const [draft, setDraft] = useState<Record<PitchChannel, string> & { subject: string }>({ whatsapp: "", email: "", sms: "", subject: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Error | null>(null);

  const options = useQuery("pitch-options", () => api.listBusinesses({ ...DEFAULT_FILTERS, pageSize: 60 }));
  const businessId = chosenId || options.data?.items[0]?.id || "";
  const biz = useQuery(businessId ? `biz:${businessId}` : null, () => api.getBusiness(businessId));
  const b = biz.data;

  const generate = async () => {
    if (!businessId) return;
    setBusy(true);
    setErr(null);
    try {
      const p = await api.generatePitches(businessId, service, tone);
      markOnboarding("pitch");
      setSet(p);
      setDraft({ whatsapp: p.whatsapp, email: p.email, sms: p.sms, subject: p.subject });
    } catch (e) {
      setErr(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setBusy(false);
    }
  };

  const logSent = async (channel: PitchChannel) => {
    if (!b) return;
    try {
      await api.bulkSetLeadStatus([b.id], "contacted");
      const lead = (await api.listSavedLeads()).find((l) => l.businessId === b.id);
      if (lead) await api.addOutreach(lead.id, { channel, summary: `Sent ${PITCH_SERVICES.find((s) => s.id === service)?.label.toLowerCase()} pitch by ${channel}.` });
      toast("success", "Logged in outreach history", `${b.name} is now marked Contacted.`);
    } catch (e) {
      toast("error", "Couldn't log outreach", e instanceof Error ? e.message : undefined);
    }
  };

  const smsSegments = Math.max(1, Math.ceil(draft.sms.length / 160));
  const linkCls = "inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium transition-colors max-sm:h-11";

  return (
    <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
      <Card className="h-fit space-y-5 p-5">
        <div>
          <Label htmlFor="p-biz">Business</Label>
          {options.error ? (
            <ErrorState error={options.error} onRetry={options.refetch} className="py-6" />
          ) : options.data ? (
            options.data.items.length ? (
              <Select id="p-biz" value={businessId} onChange={(e) => { setBusinessId(e.target.value); setSet(null); }}>
                {b && !options.data.items.some((x) => x.id === b.id) && <option value={b.id}>{b.name} — {b.city}</option>}
                {options.data.items.map((x) => <option key={x.id} value={x.id}>{x.name} — {x.city}</option>)}
              </Select>
            ) : (
              <p className="text-sm text-muted">No businesses yet. Run a research job first.</p>
            )
          ) : <Skeleton className="h-10" />}
          {b && (
            <div className="mt-3 rounded-xl border border-line p-3 text-[13px]">
              <p className="font-medium">{b.name}</p>
              <p className="text-xs text-subtle">{b.category} · {b.city} · {b.phone ?? "no phone listed"}</p>
              <div className="mt-2"><WebsiteStatusBadge status={b.website.status} /></div>
            </div>
          )}
        </div>
        <div>
          <Label>Service</Label>
          <ServicePicker value={service} onChange={(s) => { setService(s); setSet(null); }} />
        </div>
        <div>
          <Label htmlFor="p-tone">Tone</Label>
          <Select id="p-tone" value={tone} onChange={(e) => setTone(e.target.value as PitchTone)}>
            <option value="friendly">Friendly</option><option value="formal">Formal</option><option value="direct">Direct</option>
          </Select>
        </div>
        <Button variant="primary" size="lg" className="w-full" onClick={generate} loading={busy} disabled={!businessId}>
          <Wand2 className="h-4 w-4" /> {set ? "Regenerate drafts" : "Draft messages"}
        </Button>
      </Card>

      <div className="min-w-0">
        {err ? (
          <Card><ErrorState error={err} onRetry={generate} /></Card>
        ) : busy ? (
          <div className="grid gap-4">{[0, 1, 2].map((i) => <Card key={i} className="p-5"><SkeletonRows rows={4} /></Card>)}</div>
        ) : !set ? (
          <Card><EmptyState icon={<Wand2 />} title="No drafts yet" body="Pick a business and a service. You'll get WhatsApp, email and SMS versions, each listing the verified facts it uses." /></Card>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={set.generatedAt} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="grid gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={sample ? "info" : "violet"}>{sample ? "Sample · filled from a template" : "Draft from your template"}</Badge>
                <span className="text-xs text-subtle">Based on:</span>
                {set.basedOn.map((f) => <Badge key={f} tone="lime"><Check className="h-3 w-3" />{f}</Badge>)}
              </div>

              {CHANNELS.map((c) => {
                const text = c.id === "email" ? `Subject: ${draft.subject}\n\n${draft.email}` : draft[c.id];
                return (
                  <Card key={c.id} className="p-5">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <c.icon className="h-4 w-4 text-brand" aria-hidden />
                      <h2 className="text-sm font-medium">{c.label}</h2>
                      {c.id === "sms" && <span className={cn("tabular text-xs", draft.sms.length > 160 ? "text-warn" : "text-subtle")}>{draft.sms.length} chars · {smsSegments} SMS</span>}
                      <span className="ml-auto flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => copy(c.id, text)} aria-label={`Copy ${c.label} draft`}>
                          {copied === c.id ? <Check className="h-3.5 w-3.5 text-brand" /> : <Copy className="h-3.5 w-3.5" />} {copied === c.id ? "Copied" : "Copy"}
                        </Button>
                        {c.id === "whatsapp" && (b?.phone ? (
                          <a className={cn(linkCls, "bg-accent text-accent-fg [box-shadow:var(--shadow-accent)] hover:bg-accent-hover")} href={waLink(b.phone, draft.whatsapp)} target="_blank" rel="noreferrer noopener">
                            <MessageCircle className="h-3.5 w-3.5" /> Open in WhatsApp
                          </a>
                        ) : <span className="text-xs text-subtle">No phone number on file</span>)}
                        {c.id === "email" && (b?.email ? (
                          <a className={cn(linkCls, "border border-line-strong hover:bg-fg/[0.04]")} href={`mailto:${b.email}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.email)}`}>
                            <Mail className="h-3.5 w-3.5" /> Open in mail app
                          </a>
                        ) : <span className="text-xs text-subtle">No email on file</span>)}
                        {c.id === "sms" && b?.phone && (
                          <a className={cn(linkCls, "border border-line-strong hover:bg-fg/[0.04]")} href={smsLink(b.phone, draft.sms)}>
                            <MessageSquareText className="h-3.5 w-3.5" /> Open in messages
                          </a>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => logSent(c.id)} title="Record that you sent this yourself">
                          <Send className="h-3.5 w-3.5" /> Log as sent
                        </Button>
                      </span>
                    </div>
                    {c.id === "email" && (
                      <div className="mb-3"><Label htmlFor="p-subj">Subject</Label><Input id="p-subj" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></div>
                    )}
                    <Textarea id={`p-${c.id}`} aria-label={`${c.label} message`} value={draft[c.id]} onChange={(e) => setDraft({ ...draft, [c.id]: e.target.value })} className={c.id === "sms" ? "min-h-[90px]" : "min-h-[170px]"} />
                  </Card>
                );
              })}
              <p className="flex items-center gap-1.5 text-xs text-subtle"><Info className="h-3.5 w-3.5" aria-hidden /> The buttons open your own app with the message pre-filled. You press send.</p>
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

function TemplateEditor({ service, setService }: { service: PitchService; setService: (s: PitchService) => void }) {
  const toast = useToast();
  const list = useQuery("pitch-templates", () => api.listPitchTemplates());
  const current = list.data?.find((t) => t.service === service) ?? null;
  return (
    <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
      <Card className="h-fit space-y-4 p-5">
        <div>
          <Label>Service</Label>
          <ServicePicker value={service} onChange={setService} />
        </div>
        <div>
          <p className="mb-2 text-xs text-subtle">Placeholders</p>
          <div className="flex flex-wrap gap-1.5">{PLACEHOLDERS.map((p) => <code key={p} className="rounded-md border border-line bg-fg/[0.03] px-1.5 py-0.5 font-mono text-[11px] text-muted">{`{{${p}}}`}</code>)}</div>
          <p className="mt-3 text-xs leading-relaxed text-subtle"><code className="font-mono">{"{{finding}}"}</code> is always filled from verified research or the audit, never made up.</p>
        </div>
      </Card>
      <Card className="min-w-0 p-5">
        {list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : !current ? <SkeletonRows rows={8} /> : (
          <TemplateForm
            key={`${current.service}:${current.updatedAt ?? "default"}`}
            template={current}
            onSaved={(t, prev) => {
              list.setData((all) => all?.map((x) => (x.service === t.service ? t : x)));
              toast("success", "Template saved", `${t.label} drafts will use your version.`, {
                label: "Undo",
                onClick: async () => {
                  const restored = prev.custom ? await api.savePitchTemplate(prev) : await api.resetPitchTemplate(prev.service);
                  list.setData((all) => all?.map((x) => (x.service === restored.service ? restored : x)));
                },
              });
            }}
            onReset={async () => {
              const t = await api.resetPitchTemplate(current.service);
              list.setData((all) => all?.map((x) => (x.service === t.service ? t : x)));
              toast("info", "Template reset to default");
            }}
          />
        )}
      </Card>
    </div>
  );
}

function TemplateForm({ template, onSaved, onReset }: { template: PitchTemplate; onSaved: (t: PitchTemplate, prev: PitchTemplate) => void; onReset: () => Promise<void> }) {
  const [t, setT] = useState(template);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const dirty = JSON.stringify(t) !== JSON.stringify(template);
  const field = (k: "subject" | PitchChannel) => (e: { target: { value: string } }) => setT({ ...t, [k]: e.target.value });

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          onSaved(await api.savePitchTemplate(t), template);
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[15px] font-medium">{t.label}</h2>
        <Badge tone={template.custom ? "lime" : "neutral"}>{template.custom ? "Your version" : "Default"}</Badge>
        <span className="ml-auto flex gap-2">
          {template.custom && <Button type="button" size="sm" variant="ghost" onClick={() => setConfirm(true)}><RotateCcw className="h-3.5 w-3.5" /> Reset</Button>}
          <Button type="submit" size="sm" variant="primary" loading={saving} disabled={!dirty}><Save className="h-3.5 w-3.5" /> Save template</Button>
        </span>
      </div>
      <div><Label htmlFor="t-subj">Email subject</Label><Input id="t-subj" value={t.subject} onChange={field("subject")} /></div>
      <div><Label htmlFor="t-wa">WhatsApp</Label><Textarea id="t-wa" value={t.whatsapp} onChange={field("whatsapp")} className="min-h-[140px] font-mono text-[13px]" /></div>
      <div><Label htmlFor="t-em">Email</Label><Textarea id="t-em" value={t.email} onChange={field("email")} className="min-h-[180px] font-mono text-[13px]" /></div>
      <div><Label htmlFor="t-sms" hint={<span className="tabular">{t.sms.length} chars</span>}>SMS</Label><Textarea id="t-sms" value={t.sms} onChange={field("sms")} className="min-h-[80px] font-mono text-[13px]" /></div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={onReset} title="Reset this template?" body="Your edited version will be replaced by the default text." confirmLabel="Reset template" />
    </form>
  );
}
