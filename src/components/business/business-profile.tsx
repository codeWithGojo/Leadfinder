"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import {
  ArrowUpRight, Bookmark, BookmarkCheck, Building2, CheckCircle2, AtSign, CircleHelp, FileSearch, Globe, Users, Lightbulb, Mail, MapPin, MessageSquareText, NotebookPen, Phone, Sparkles, Star, XCircle,
} from "lucide-react";
import { api } from "@/lib/api";
import { useQuery } from "@/hooks/use-query";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { Reveal } from "@/components/motion/reveal";
import { ScoreRing } from "@/components/motion/score-ring";
import { TiltCard } from "@/components/motion/tilt-card";
import { Spotlight } from "@/components/motion/spotlight";
import { NoteModal } from "@/components/leads/note-modal";
import { WhyThisLead } from "./why-this-lead";
import { ConfidenceBadge, LeadStatusBadge, WebsiteStatusBadge } from "./badges";
import { bestChannel, opportunityFactors, recommendations } from "./insights";
import { cn, fmtDate, scoreTone, timeAgo, toneColor } from "@/lib/utils";

const SECTIONS = [
  ["overview", "Overview"],
  ["verification", "Website verification"],
  ["presence", "Online presence"],
  ["audit", "Audit"],
  ["opportunity", "Opportunity"],
  ["outreach", "Outreach"],
  ["notes", "Notes"],
] as const;

export function BusinessProfile() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const biz = useQuery(`biz:${id}`, () => api.getBusiness(id));
  const audit = useQuery(`audit:${id}`, () => api.getAudit(id));
  const leads = useQuery("saved", () => api.listSavedLeads());
  const [noteOpen, setNoteOpen] = useState(false);
  const [why, setWhy] = useState(false);

  if (biz.error) return <Card><ErrorState error={biz.error} onRetry={biz.refetch} /></Card>;
  if (biz.data === null) return <Card><EmptyState icon={<Building2 />} title="Business not found" action={<Link href="/leads" className="inline-flex min-h-11 items-center text-sm text-brand">Back to directory</Link>} /></Card>;
  if (!biz.data) return (<div className="space-y-5"><Skeleton className="h-10 w-72" /><div className="grid gap-5 lg:grid-cols-3"><Card className="h-56 p-6"><SkeletonRows rows={3} /></Card><Card className="h-56 p-6"><SkeletonRows rows={3} /></Card><Card className="h-56 p-6"><SkeletonRows rows={3} /></Card></div></div>);

  const b = biz.data;
  const a = audit.data ?? null;
  const lead = leads.data?.find((l) => l.businessId === b.id);
  const factors = opportunityFactors(b, a);
  const recs = recommendations(b, a);
  const channel = bestChannel(b);

  const toggleSave = async () => {
    biz.setData((d) => d && { ...d, saved: !b.saved });
    try {
      await api.setSaved(b.id, !b.saved);
      toast("success", b.saved ? "Removed from saved leads" : "Saved to leads");
      void leads.refetch();
    } catch (e) {
      biz.setData((d) => d && { ...d, saved: b.saved });
      toast("error", "Could not update", e instanceof Error ? e.message : undefined);
    }
  };

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        crumbs={[{ label: "Businesses", href: "/leads" }, { label: b.name }]}
        title={b.name}
        description={<span className="flex flex-wrap items-center gap-2">{b.category} · {b.address ?? `${b.city}, ${b.country}`} <WebsiteStatusBadge status={b.website.status} /> {lead && <LeadStatusBadge status={lead.status} />}</span>}
        actions={
          <>
            <Button variant="outline" onClick={() => setNoteOpen(true)}><NotebookPen className="h-4 w-4" /> Add note</Button>
            <Button variant={b.saved ? "secondary" : "outline"} onClick={toggleSave} aria-pressed={b.saved}>
              {b.saved ? <BookmarkCheck className="h-4 w-4 text-brand" /> : <Bookmark className="h-4 w-4" />} {b.saved ? "Saved" : "Save lead"}
            </Button>
            <Link href={`/pitches?business=${b.id}`} className="group/btn relative inline-flex h-10 items-center gap-2 overflow-hidden rounded-xl bg-accent px-4 text-sm font-medium text-accent-fg transition-transform active:scale-95">
              <Sparkles className="h-4 w-4" /> Generate pitch
            </Link>
          </>
        }
      />

      <nav aria-label="Profile sections" className="sticky top-[105px] z-30 -mx-1 mb-6 overflow-x-auto px-1 py-1">
        <div className="glass inline-flex gap-1 rounded-full bg-surface/70 p-1">
          {SECTIONS.map(([k, l]) => (
            <a key={k} href={`#${k}`} className="whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-fg/[0.06] hover:text-fg">{l}</a>
          ))}
        </div>
      </nav>

      <Reveal className="space-y-5">
        {/* Overview */}
        <section id="overview" className="grid scroll-mt-40 gap-5 lg:grid-cols-[1.2fr_1fr_1fr]">
          <Card data-reveal className="p-6">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">Scores</p>
            <div className="mt-4 flex flex-wrap items-center justify-around gap-6">
              <div className="text-center">
                <ScoreRing score={b.opportunityScore} size={128} />
                <button type="button" onClick={() => setWhy(true)} className="mt-2 inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-brand underline-offset-4 hover:underline">Why this score?</button>
              </div>
              <div className="text-center"><ScoreRing score={b.digitalPresenceScore} size={128} /><p className="mt-2 text-xs text-muted">Digital presence</p></div>
            </div>
            <div className="mt-5 flex items-center justify-between rounded-xl border border-line px-4 py-3 text-[13px]">
              <span className="text-muted">Research confidence</span>
              <ConfidenceBadge value={b.researchConfidence} />
            </div>
          </Card>
          <Card data-reveal className="p-6">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">Contact</p>
            <dl className="mt-4 space-y-4 text-sm">
              <Row icon={<Phone />} label="Phone">{b.phone ? <a href={`tel:${b.phone.replace(/\s/g, "")}`} className="hover:text-brand">{b.phone}</a> : <Missing />}</Row>
              <Row icon={<Mail />} label="Email">{b.email ? <a href={`mailto:${b.email}`} className="hover:text-brand">{b.email}</a> : <Missing />}</Row>
              <Row icon={<Globe />} label="Website">{b.website.url ? <a href={b.website.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 hover:text-brand">{b.website.url.replace("https://", "")}<ArrowUpRight className="h-3 w-3" /></a> : <span className="text-muted">None verified</span>}</Row>
              <Row icon={<Star />} label="Google rating">{b.googleRating ? <span className="tabular">{b.googleRating} <span className="text-subtle">({b.reviewCount} reviews)</span></span> : <Missing />}</Row>
            </dl>
          </Card>
          <Card data-reveal className="p-6">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">Location</p>
            <div className="dot-grid relative mt-4 grid h-28 place-items-center overflow-hidden rounded-xl border border-line">
              <span className="relative grid place-items-center">
                <span className="absolute h-6 w-6 animate-pulse-ring rounded-full border border-brand/60" />
                <MapPin className="h-6 w-6 text-brand" />
              </span>
            </div>
            <p className="mt-3 text-sm">{b.address ?? "Address not verified"}</p>
            <p className="text-xs text-subtle">{b.city}, {b.country}</p>
            {b.coordinates && (
              <a className="mt-3 inline-flex items-center gap-1 text-[13px] text-muted hover:text-fg" target="_blank" rel="noreferrer noopener" href={`https://www.google.com/maps/search/?api=1&query=${b.coordinates.lat},${b.coordinates.lng}`}>
                Open in Maps <ArrowUpRight className="h-3 w-3" />
              </a>
            )}
          </Card>
        </section>

        {/* Verification */}
        <section id="verification" className="scroll-mt-40">
          <Card data-reveal>
            <CardHeader
              title="Website verification"
              description={`${b.website.sourcesInvestigated.length} sources investigated · ${b.website.verifiedAt ? `verified ${fmtDate(b.website.verifiedAt)}` : "not yet verified"}`}
              action={<span className="flex items-center gap-2"><WebsiteStatusBadge status={b.website.status} /><ConfidenceBadge value={b.website.confidence} /></span>}
            />
            <div className="grid gap-6 p-5 lg:grid-cols-[1fr_280px]">
              <ol className="relative space-y-4 border-l border-line pl-6">
                {b.website.evidence.map((e, i) => {
                  const Icon = e.supports === "has_website" ? CheckCircle2 : e.supports === "no_website" ? XCircle : CircleHelp;
                  const c = e.supports === "has_website" ? "text-info" : e.supports === "no_website" ? "text-brand" : "text-warn";
                  return (
                    <li key={i} className="relative">
                      <span className="absolute -left-[33px] top-0.5 grid h-5 w-5 place-items-center rounded-full border border-line bg-surface"><Icon className={cn("h-3.5 w-3.5", c)} /></span>
                      <p className="text-sm font-medium">{e.source}</p>
                      <p className="text-[13px] text-muted">{e.finding}</p>
                      <p className="mt-0.5 text-[11px] text-subtle">Checked {timeAgo(e.checkedAt)}</p>
                    </li>
                  );
                })}
              </ol>
              <div className="space-y-4">
                <div className="rounded-xl border border-line p-4">
                  <p className="text-xs text-subtle">Sources investigated</p>
                  <ul className="mt-2 space-y-1.5 text-[13px]">{b.website.sourcesInvestigated.map((s) => <li key={s} className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-subtle" />{s}</li>)}</ul>
                </div>
                {b.website.alternativeDomains.length > 0 && (
                  <div className="rounded-xl border border-warn/20 bg-warn/[0.05] p-4">
                    <p className="text-xs text-warn">Possible domains to check</p>
                    <ul className="mt-2 space-y-1 text-[13px] text-muted">{b.website.alternativeDomains.map((d) => <li key={d} className="font-mono">{d}</li>)}</ul>
                  </div>
                )}
                {b.website.status === "no_website" && (
                  <p className="text-xs leading-relaxed text-subtle">Classified as “no website” only because every source above agreed — not from a missing Maps field alone.</p>
                )}
              </div>
            </div>
          </Card>
        </section>

        {/* Presence + audit */}
        <div className="grid gap-5 lg:grid-cols-2">
          <section id="presence" className="scroll-mt-40">
            <Card data-reveal className="h-full">
              <CardHeader title="Online presence" description="Social profiles found during investigation" />
              <div className="space-y-2 p-5">
                {b.socials.length === 0 ? <p className="text-sm text-muted">No social profiles found.</p> : b.socials.map((s) => {
                  const Icon = s.network === "facebook" ? Users : s.network === "instagram" ? AtSign : Globe;
                  return (
                    <a key={s.url} href={s.url} target="_blank" rel="noreferrer noopener" className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 transition-colors hover:border-line-strong hover:bg-fg/[0.02]">
                      <Icon className="h-4 w-4 text-muted" />
                      <span className="flex-1 text-sm capitalize">{s.network}</span>
                      <span className="tabular text-[13px] text-muted">{s.followers != null ? `${new Intl.NumberFormat("en", { notation: "compact" }).format(s.followers)} followers` : "—"}</span>
                      <span className="text-xs text-subtle">last post {timeAgo(s.lastPostAt)}</span>
                    </a>
                  );
                })}
              </div>
            </Card>
          </section>

          <section id="audit" className="scroll-mt-40">
            <Card data-reveal className="h-full">
              <CardHeader title="Website audit" description={a ? `Audited ${fmtDate(a.createdAt)}` : undefined} action={a && <Link href={`/leads/${b.id}/audit`} className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-fg">Full report <ArrowUpRight className="h-3.5 w-3.5" /></Link>} />
              <div className="p-5">
                {audit.error ? <ErrorState error={audit.error} onRetry={audit.refetch} /> : audit.loading ? <Skeleton className="h-40" /> : !a ? (
                  <EmptyState className="py-8" icon={<FileSearch />} title={b.website.url ? "No audit yet" : "Nothing to audit"} body={b.website.url ? "Request an audit to measure performance, SEO and security." : "No website was verified for this business."} />
                ) : (
                  <div className="flex flex-col items-center gap-6 sm:flex-row">
                    <ScoreRing score={a.overallScore} size={150} segments={a.categories.map((c) => ({ label: c.label, score: c.score }))} />
                    <ul className="w-full space-y-2.5">
                      {a.categories.map((c) => (
                        <li key={c.key} className="text-[13px]">
                          <div className="mb-1 flex justify-between"><span className="text-muted">{c.label}</span><span className="tabular" style={{ color: toneColor[scoreTone(c.score)] }}>{c.score ?? "—"}</span></div>
                          <Progress value={c.score ?? 0} color={toneColor[scoreTone(c.score)]} label={c.label} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Card>
          </section>
        </div>

        {/* Opportunity + recommendations */}
        <section id="opportunity" className="grid scroll-mt-40 gap-5 lg:grid-cols-2">
          <Card data-reveal>
            <CardHeader title="Opportunity analysis" description="Factors behind the opportunity score" />
            <ul className="space-y-4 p-5">
              {factors.map((f) => (
                <li key={f.label}>
                  <div className="mb-1.5 flex justify-between text-[13px]"><span>{f.label}</span><span className="tabular text-muted">{f.value}</span></div>
                  <Progress value={f.value} color={toneColor[scoreTone(f.value)]} label={f.label} />
                  <p className="mt-1 text-xs text-subtle">{f.note}</p>
                </li>
              ))}
            </ul>
          </Card>
          <Card data-reveal>
            <CardHeader title="Recommendations" description={api.mode === "demo" ? "Rule-based from verified data (demo mode — not AI output)" : "AI-generated from verified data"} action={<Badge tone="violet"><Lightbulb className="h-3 w-3" /> {api.mode === "demo" ? "Rules" : "AI"}</Badge>} />
            <div className="grid gap-3 p-5 sm:grid-cols-2">
              {recs.map((r) => (
                <TiltCard key={r.title} max={6} className="rounded-2xl">
                  <Spotlight className="h-full rounded-2xl border border-line bg-fg/[0.02] p-4">
                    <p className="text-sm font-medium">{r.title}</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted">{r.body}</p>
                  </Spotlight>
                </TiltCard>
              ))}
            </div>
          </Card>
        </section>

        {/* Outreach + notes */}
        <div className="grid gap-5 lg:grid-cols-2">
          <section id="outreach" className="scroll-mt-40">
            <Card data-reveal className="h-full p-6">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">Outreach preparation</p>
              <p className="mt-3 text-lg font-medium">Best channel: <span className="text-brand">{channel.channel}</span></p>
              <p className="mt-1 text-sm text-muted">{channel.reason}</p>
              <ul className="mt-4 space-y-2 text-[13px] text-muted">
                {recs.slice(0, 2).map((r) => <li key={r.title} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />{r.title}</li>)}
              </ul>
              <Link href={`/pitches?business=${b.id}`} className="mt-5 inline-flex items-center gap-2 rounded-xl border border-line-strong px-4 py-2 text-sm transition-colors hover:bg-fg/[0.04]">
                <MessageSquareText className="h-4 w-4" /> Draft a pitch
              </Link>
              <p className="mt-3 text-xs text-subtle">Messages are never sent automatically.</p>
            </Card>
          </section>
          <section id="notes" className="scroll-mt-40">
            <Card data-reveal className="h-full">
              <CardHeader title="Notes & activity" action={<Button size="sm" variant="ghost" onClick={() => setNoteOpen(true)}><NotebookPen className="h-3.5 w-3.5" /> Add</Button>} />
              <div className="p-5">
                {!lead ? (
                  <p className="text-sm text-muted">Save this business as a lead to track notes and outreach.</p>
                ) : lead.notes.length + lead.outreach.length === 0 ? (
                  <p className="text-sm text-muted">No notes or outreach yet.</p>
                ) : (
                  <ul className="space-y-3">
                    {[...lead.notes.map((n) => ({ id: n.id, at: n.at, text: n.body, kind: "Note" })), ...lead.outreach.map((o) => ({ id: o.id, at: o.at, text: o.summary, kind: o.channel }))]
                      .sort((x, y) => y.at.localeCompare(x.at))
                      .map((x) => (
                        <li key={x.id} className="rounded-xl border border-line p-3">
                          <div className="mb-1 flex justify-between text-[11px] uppercase tracking-wider text-subtle"><span>{x.kind}</span><span>{timeAgo(x.at)}</span></div>
                          <p className="text-[13px]">{x.text}</p>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            </Card>
          </section>
        </div>
      </Reveal>

      <WhyThisLead business={why ? b : null} onClose={() => setWhy(false)} />
      <NoteModal business={noteOpen ? b : null} onClose={() => setNoteOpen(false)} onSaved={() => { void leads.refetch(); biz.setData((d) => d && { ...d, saved: true }); }} />
    </div>
  );
}

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-subtle [&_svg]:h-4 [&_svg]:w-4">{icon}</span>
      <div className="min-w-0"><dt className="text-xs text-subtle">{label}</dt><dd className="truncate">{children}</dd></div>
    </div>
  );
}
const Missing = () => <span className="text-subtle">Not found</span>;
