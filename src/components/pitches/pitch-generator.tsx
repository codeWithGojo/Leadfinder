"use client";
import { AnimatePresence, motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Check, Copy, FileText, Mail, MessageCircle, Sparkles, Wand2, Info } from "lucide-react";
import { api } from "@/lib/api";
import { useQuery } from "@/hooks/use-query";
import { DEFAULT_FILTERS } from "@/hooks/use-lead-filters";
import type { Pitch, PitchKind } from "@/types";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { WebsiteStatusBadge } from "@/components/business/badges";
import { cn } from "@/lib/utils";

const KINDS: { value: PitchKind; label: string; icon: typeof Mail; hint: string }[] = [
  { value: "whatsapp", label: "WhatsApp", icon: MessageCircle, hint: "Short, conversational" },
  { value: "email", label: "Email", icon: Mail, hint: "With subject line" },
  { value: "intro", label: "Intro", icon: Sparkles, hint: "One-paragraph intro" },
  { value: "proposal", label: "Proposal", icon: FileText, hint: "Redesign proposal" },
];

export function PitchGenerator() {
  const sp = useSearchParams();
  const toast = useToast();
  const [chosenId, setBusinessId] = useState(sp.get("business") ?? "");
  const [kind, setKind] = useState<PitchKind>((sp.get("kind") as PitchKind) || "whatsapp");
  const [tone, setTone] = useState<"friendly" | "formal" | "direct">("friendly");
  const [pitch, setPitch] = useState<Pitch | null>(null);
  const [body, setBody] = useState("");
  const [subject, setSubject] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Error | null>(null);
  const [copied, setCopied] = useState(false);

  const options = useQuery("pitch-options", () => api.listBusinesses({ ...DEFAULT_FILTERS, pageSize: 60 }));
  const businessId = chosenId || options.data?.items[0]?.id || "";
  const biz = useQuery(businessId ? `biz:${businessId}` : null, () => api.getBusiness(businessId));

  const generate = async () => {
    if (!businessId) return;
    setBusy(true);
    setErr(null);
    try {
      const p = await api.generatePitch(businessId, kind, tone);
      setPitch(p);
      setBody(p.body);
      setSubject(p.subject ?? "");
    } catch (e) {
      setErr(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(kind === "email" && subject ? `Subject: ${subject}\n\n${body}` : body);
    setCopied(true);
    toast("success", "Copied to clipboard");
    setTimeout(() => setCopied(false), 1600);
  };

  const b = biz.data;
  const phone = b?.phone?.replace(/[^\d]/g, "");

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader title="Pitch generator" description="Personalised outreach grounded in each business's verified research. You review, edit and send — nothing is sent automatically." />

      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        <Card className="h-fit space-y-5 p-5">
          <div>
            <Label htmlFor="p-biz">Business</Label>
            {options.data ? (
              <Select id="p-biz" value={businessId} onChange={(e) => { setBusinessId(e.target.value); setPitch(null); }}>
                {b && !options.data.items.some((x) => x.id === b.id) && <option value={b.id}>{b.name} — {b.city}</option>}
                {options.data.items.map((x) => <option key={x.id} value={x.id}>{x.name} — {x.city}</option>)}
              </Select>
            ) : <Skeleton className="h-10" />}
            {b && (
              <div className="mt-3 rounded-xl border border-line p-3 text-[13px]">
                <p className="font-medium">{b.name}</p>
                <p className="text-xs text-subtle">{b.category} · {b.city}</p>
                <div className="mt-2"><WebsiteStatusBadge status={b.website.status} /></div>
              </div>
            )}
          </div>

          <div>
            <Label>Format</Label>
            <div className="grid grid-cols-2 gap-2">
              {KINDS.map((k) => (
                <button
                  key={k.value}
                  onClick={() => { setKind(k.value); setPitch(null); }}
                  aria-pressed={kind === k.value}
                  className={cn("rounded-xl border p-3 text-left transition-all active:scale-[0.98]", kind === k.value ? "border-lime/40 bg-lime/[0.06]" : "border-line hover:border-line-strong")}
                >
                  <k.icon className={cn("h-4 w-4", kind === k.value ? "text-lime" : "text-muted")} />
                  <p className="mt-2 text-[13px] font-medium">{k.label}</p>
                  <p className="text-[11px] text-subtle">{k.hint}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label htmlFor="p-tone">Tone</Label>
            <Select id="p-tone" value={tone} onChange={(e) => setTone(e.target.value as typeof tone)}>
              <option value="friendly">Friendly</option><option value="formal">Formal</option><option value="direct">Direct</option>
            </Select>
          </div>

          <Button variant="primary" size="lg" className="w-full" onClick={generate} loading={busy} disabled={!businessId} magnetic>
            <Wand2 className="h-4 w-4" /> {pitch ? "Regenerate" : "Generate pitch"}
          </Button>
        </Card>

        <Card className="flex min-h-[520px] flex-col">
          {err ? <ErrorState error={err} onRetry={generate} /> : busy ? (
            <div className="space-y-3 p-6">
              <div className="flex items-center gap-2 text-[13px] text-muted"><Sparkles className="h-4 w-4 animate-pulse text-lime" /> Drafting from verified research…</div>
              {Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className={i % 3 === 2 ? "w-2/3" : "w-full"} />)}
            </div>
          ) : !pitch ? (
            <EmptyState className="flex-1" icon={<Wand2 />} title="No draft yet" body="Choose a business and format, then generate. Every draft lists the verified facts it used." />
          ) : (
            <AnimatePresence mode="wait">
              <motion.div key={pitch.generatedAt} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-1 flex-col">
                <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
                  <Badge tone={api.mode === "demo" ? "info" : "violet"}>{api.mode === "demo" ? "Demo template — not AI-generated" : "AI draft"}</Badge>
                  <span className="ml-auto flex gap-2">
                    <Button size="sm" variant="outline" onClick={copy}>
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span key={String(copied)} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} className="inline-flex">
                          {copied ? <Check className="h-3.5 w-3.5 text-lime" /> : <Copy className="h-3.5 w-3.5" />}
                        </motion.span>
                      </AnimatePresence>
                      {copied ? "Copied" : "Copy"}
                    </Button>
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-3 p-5">
                  {kind === "email" && (
                    <div><Label htmlFor="p-subj">Subject</Label><Input id="p-subj" value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
                  )}
                  <Label htmlFor="p-body" hint={<span className="tabular">{body.length} chars</span>}>Message (editable)</Label>
                  <Textarea id="p-body" value={body} onChange={(e) => setBody(e.target.value)} className="min-h-[300px] flex-1 font-[450]" />
                  <div>
                    <p className="mb-2 text-xs text-subtle">Based on verified facts</p>
                    <div className="flex flex-wrap gap-1.5">{pitch.basedOn.map((f) => <Badge key={f} tone="lime"><Check className="h-3 w-3" />{f}</Badge>)}</div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3">
                  <p className="flex items-center gap-1.5 text-xs text-subtle"><Info className="h-3.5 w-3.5" /> Opening a channel only pre-fills a draft. You press send.</p>
                  <span className="ml-auto flex gap-2">
                    {kind === "whatsapp" && phone && <a className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-line-strong px-3 text-[13px] hover:bg-white/[0.04]" href={`https://wa.me/${phone}?text=${encodeURIComponent(body)}`} target="_blank" rel="noreferrer noopener"><MessageCircle className="h-3.5 w-3.5" /> Open in WhatsApp</a>}
                    {kind === "email" && b?.email && <a className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-line-strong px-3 text-[13px] hover:bg-white/[0.04]" href={`mailto:${b.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}><Mail className="h-3.5 w-3.5" /> Open in mail app</a>}
                  </span>
                </div>
              </motion.div>
            </AnimatePresence>
          )}
        </Card>
      </div>
    </div>
  );
}
