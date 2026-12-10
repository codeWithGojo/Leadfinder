/**
 * Demo adapter. Uses fictional sample data and a deterministic, time-based
 * research *simulation*. The UI labels everything from here as demo data —
 * it never claims real research happened.
 */
import type {
  Business,
  LeadFilters,
  Pitch,
  ResearchEvent,
  ResearchJob,
  ResearchSettings,
  ResearchStage,
  SavedLead,
} from "@/types";
import type { LocalLeadApi } from "./contract";
import {
  CATEGORY_NAMES,
  CITY_NAMES,
  COUNTRY_NAMES,
  SAMPLE_ACCOUNT,
  SAMPLE_BUSINESSES,
  buildSampleAdmin,
  buildSampleAudit,
  buildSampleSavedLeads,
  hash,
} from "@/lib/mock/data";

const wait = (ms = 280 + Math.random() * 320) => new Promise((r) => setTimeout(r, ms));
const hasStorage = () => typeof window !== "undefined" && !!window.localStorage;

function load<T>(key: string, fallback: () => T): T {
  if (!hasStorage()) return fallback();
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    /* corrupted storage — reset below */
  }
  const v = fallback();
  localStorage.setItem(key, JSON.stringify(v));
  return v;
}
function save<T>(key: string, v: T) {
  if (hasStorage()) localStorage.setItem(key, JSON.stringify(v));
}

const K = { leads: "ll.demo.leads.v2", jobs: "ll.demo.jobs.v2" };

/* ---------------- research simulation ---------------- */

interface StoredJob {
  id: string;
  settings: ResearchSettings;
  startedAt: number;
  pausedAt: number | null;
  pausedTotal: number;
  cancelledAt: number | null;
}

const DURATION = { quick: 40_000, standard: 75_000, deep: 120_000 } as const;
const STAGES: [ResearchStage, number][] = [
  ["planning", 0.05],
  ["discovering", 0.35],
  ["investigating", 0.6],
  ["verifying", 0.75],
  ["auditing", 0.92],
  ["ranking", 1],
];

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

function poolFor(s: ResearchSettings): Business[] {
  const text = `${s.objective} ${s.location} ${s.category}`.toLowerCase();
  const cities = CITY_NAMES.filter((c) => text.includes(c.toLowerCase()));
  const cats = CATEGORY_NAMES.filter((c) => text.includes(c.toLowerCase().replace(/s$/, "")) || text.includes(c.toLowerCase()));
  let pool = SAMPLE_BUSINESSES.filter(
    (b) => (cities.length === 0 || cities.includes(b.city)) && (cats.length === 0 || cats.includes(b.category)),
  );
  // Too few matches: widen location first, never silently change the requested category.
  if (pool.length < 6 && cats.length) pool = SAMPLE_BUSINESSES.filter((b) => cats.includes(b.category));
  if (pool.length < 6) pool = SAMPLE_BUSINESSES.filter((b) => cities.length === 0 || cities.includes(b.city));
  if (pool.length < 6) pool = SAMPLE_BUSINESSES;
  return [...pool].sort((a, b) => (b.opportunityScore ?? 0) - (a.opportunityScore ?? 0));
}

function materialize(j: StoredJob, now = Date.now()): ResearchJob {
  const end = j.cancelledAt ?? j.pausedAt ?? now;
  const f = clamp01((end - j.startedAt - j.pausedTotal) / DURATION[j.settings.depth]);
  const pool = poolFor(j.settings);
  const target = Math.min(j.settings.targetCount, pool.length);
  const stageIdx = STAGES.findIndex(([, upTo]) => f < upTo);
  const stage: ResearchStage = f >= 1 ? "done" : STAGES[stageIdx === -1 ? STAGES.length - 1 : stageIdx][0];

  const seg = (a: number, b: number) => Math.round(target * clamp01((f - a) / (b - a)));
  const discovered = seg(0.05, 0.35);
  const investigated = seg(0.2, 0.6);
  const verified = seg(0.45, 0.75);
  const auditable = pool.slice(0, target).filter((b) => b.website.url).length;
  const audited = j.settings.runAudits ? Math.round(auditable * clamp01((f - 0.6) / 0.32)) : 0;

  const events: ResearchEvent[] = [];
  const total = Math.floor(f * 46);
  const t0 = j.startedAt;
  for (let i = 0; i < total; i++) {
    const ef = i / 46;
    const st = STAGES.find(([, u]) => ef < u)?.[0] ?? "ranking";
    const b = pool[(i * 7 + (hash(j.id) % 11)) % Math.max(1, target)];
    const at = new Date(t0 + j.pausedTotal + ef * DURATION[j.settings.depth]).toISOString();
    const base = { id: `${j.id}_${i}`, at, stage: st, businessName: b?.name };
    if (st === "planning") events.push({ ...base, kind: "info", message: i === 0 ? "Parsed objective and built search plan" : "Selected sources: Maps listings, domain registry, social profiles" });
    else if (st === "discovering") events.push({ ...base, kind: "found", message: `Found ${b?.name} · ${b?.category} · ${b?.city}` });
    else if (st === "investigating") events.push({ ...base, kind: "info", message: `Checking listings and social profiles for ${b?.name}` });
    else if (st === "verifying")
      events.push({
        ...base,
        kind: b?.website.status === "needs_verification" ? "warning" : "verified",
        message:
          b?.website.status === "no_website"
            ? `${b.name}: no website found across 4 sources`
            : b?.website.status === "needs_verification"
              ? `${b?.name}: inconclusive — flagged for manual verification`
              : `${b?.name}: website confirmed (${b?.website.url?.replace("https://", "")})`,
      });
    else if (st === "auditing") events.push({ ...base, kind: "audit", message: b?.website.url ? `Audited ${b.website.url.replace("https://", "")}` : `Skipped audit for ${b?.name} — no site` });
    else events.push({ ...base, kind: "info", message: "Scoring opportunity and ranking prospects" });
  }

  const status: ResearchJob["status"] = j.cancelledAt ? "failed" : f >= 1 ? "completed" : j.pausedAt ? "paused" : "processing";
  return {
    id: j.id,
    settings: j.settings,
    status,
    stage,
    counts: { discovered, investigated, verified, audited, remaining: Math.max(0, target - verified) },
    events: events.reverse(),
    createdAt: new Date(j.startedAt).toISOString(),
    updatedAt: new Date(end).toISOString(),
    error: j.cancelledAt ? "Job stopped by user before completion. Partial results were kept." : null,
    resultBusinessIds: f >= 1 || j.cancelledAt ? pool.slice(0, Math.max(verified, 0)).map((b) => b.id) : [],
  };
}

function jobs(): StoredJob[] {
  return load<StoredJob[]>(K.jobs, () => [
    {
      id: "job_seed1",
      settings: { objective: "Find 60 restaurants in Johannesburg without a website or with an outdated one", location: "Johannesburg, South Africa", category: "Restaurant", targetCount: 60, depth: "standard", runAudits: true },
      startedAt: Date.now() - 3 * 86_400_000,
      pausedAt: null,
      pausedTotal: 0,
      cancelledAt: null,
    },
  ]);
}

/* ---------------- leads ---------------- */

function leads(): SavedLead[] {
  return load(K.leads, () => buildSampleSavedLeads(SAMPLE_BUSINESSES));
}

function withSaved(b: Business): Business {
  const saved = leads().some((l) => l.businessId === b.id);
  return { ...b, saved };
}

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;

/* ---------------- adapter ---------------- */

export const mockApi: LocalLeadApi = {
  mode: "demo",

  async getDashboardStats() {
    await wait();
    const all = SAMPLE_BUSINESSES;
    const months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return {
      discovered: all.length,
      qualified: all.filter((b) => (b.opportunityScore ?? 0) >= 65).length,
      noWebsite: all.filter((b) => b.website.status === "no_website").length,
      needsImprovement: all.filter((b) => b.website.status === "needs_improvement").length,
      goodPresence: all.filter((b) => b.website.status === "good").length,
      auditsCompleted: all.filter((b) => b.hasAudit).length,
      trend: months.map((m, i) => ({ month: m, discovered: 12 + i * 9 + ((i * 37) % 13), qualified: 6 + i * 5 + ((i * 17) % 7) })),
    };
  },

  async listBusinesses(f: LeadFilters) {
    await wait();
    const q = f.q.trim().toLowerCase();
    const jobIds = f.jobId ? new Set((await mockApi.getResearchJob(f.jobId))?.resultBusinessIds ?? []) : null;
    let items = SAMPLE_BUSINESSES.filter(
      (b) => !jobIds || jobIds.has(b.id),
    ).filter(
      (b) =>
        (!q || `${b.name} ${b.category} ${b.city} ${b.phone ?? ""}`.toLowerCase().includes(q)) &&
        (!f.country || b.country === f.country) &&
        (!f.city || b.city === f.city) &&
        (!f.category || b.category === f.category) &&
        (!f.websiteStatus || b.website.status === f.websiteStatus) &&
        (b.opportunityScore ?? 0) >= f.minOpportunity &&
        (b.digitalPresenceScore ?? 0) >= f.minPresence &&
        (!f.confidence || b.researchConfidence === f.confidence),
    );
    const dir = f.dir === "asc" ? 1 : -1;
    const key: Record<LeadFilters["sort"], (b: Business) => number | string> = {
      opportunity: (b) => b.opportunityScore ?? -1,
      presence: (b) => b.digitalPresenceScore ?? -1,
      rating: (b) => b.googleRating ?? -1,
      name: (b) => b.name,
      recent: (b) => b.lastInvestigatedAt ?? "",
    };
    items = [...items].sort((a, b) => (key[f.sort](a) > key[f.sort](b) ? dir : key[f.sort](a) < key[f.sort](b) ? -dir : 0));
    const start = (f.page - 1) * f.pageSize;
    return { items: items.slice(start, start + f.pageSize).map(withSaved), total: items.length, page: f.page, pageSize: f.pageSize };
  },

  async getBusiness(id) {
    await wait();
    const b = SAMPLE_BUSINESSES.find((x) => x.id === id);
    return b ? withSaved(b) : null;
  },

  async getFacets() {
    return { countries: COUNTRY_NAMES, cities: CITY_NAMES, categories: CATEGORY_NAMES };
  },

  async setSaved(businessId, saved) {
    await wait(150);
    const list = leads();
    if (saved && !list.some((l) => l.businessId === businessId)) {
      list.unshift({ id: uid("lead"), businessId, status: "new", priority: "medium", followUpAt: null, notes: [], outreach: [], createdAt: new Date().toISOString() });
    }
    save(K.leads, saved ? list : list.filter((l) => l.businessId !== businessId));
  },

  async getAudit(businessId) {
    await wait(500);
    const b = SAMPLE_BUSINESSES.find((x) => x.id === businessId);
    return b ? buildSampleAudit(b) : null;
  },

  async requestAudit() {
    await wait();
    return { jobId: uid("audit") };
  },

  async listResearchJobs() {
    await wait(200);
    return jobs().map((j) => materialize(j)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getResearchJob(id) {
    const j = jobs().find((x) => x.id === id);
    return j ? materialize(j) : null;
  },

  async startResearch(settings) {
    await wait();
    const j: StoredJob = { id: uid("job"), settings, startedAt: Date.now(), pausedAt: null, pausedTotal: 0, cancelledAt: null };
    save(K.jobs, [j, ...jobs()]);
    return materialize(j);
  },

  async pauseResearch(id) {
    const all = jobs();
    const j = all.find((x) => x.id === id);
    if (!j) throw new Error("Job not found");
    if (!j.pausedAt) j.pausedAt = Date.now();
    save(K.jobs, all);
    return materialize(j);
  },

  async resumeResearch(id) {
    const all = jobs();
    const j = all.find((x) => x.id === id);
    if (!j) throw new Error("Job not found");
    if (j.pausedAt) {
      j.pausedTotal += Date.now() - j.pausedAt;
      j.pausedAt = null;
    }
    save(K.jobs, all);
    return materialize(j);
  },

  async cancelResearch(id) {
    const all = jobs();
    const j = all.find((x) => x.id === id);
    if (!j) throw new Error("Job not found");
    j.cancelledAt = j.pausedAt ?? Date.now();
    save(K.jobs, all);
    return materialize(j);
  },

  async listSavedLeads() {
    await wait();
    return leads();
  },

  async updateLead(id, patch) {
    const list = leads();
    const l = list.find((x) => x.id === id);
    if (!l) throw new Error("Lead not found");
    Object.assign(l, patch);
    save(K.leads, list);
    return { ...l };
  },

  async addLeadNote(id, body) {
    const list = leads();
    const l = list.find((x) => x.id === id);
    if (!l) throw new Error("Lead not found");
    const note = { id: uid("note"), at: new Date().toISOString(), body };
    l.notes.unshift(note);
    save(K.leads, list);
    return note;
  },

  async addOutreach(id, entry) {
    const list = leads();
    const l = list.find((x) => x.id === id);
    if (!l) throw new Error("Lead not found");
    const e = { ...entry, id: uid("out"), at: new Date().toISOString() };
    l.outreach.unshift(e);
    save(K.leads, list);
    return e;
  },

  async removeLead(id) {
    save(K.leads, leads().filter((l) => l.id !== id));
  },

  async generatePitch(businessId, kind, tone) {
    await wait(900);
    const b = SAMPLE_BUSINESSES.find((x) => x.id === businessId);
    if (!b) throw new Error("Business not found");
    return templatePitch(b, kind, tone);
  },

  async getAccount() {
    await wait();
    return SAMPLE_ACCOUNT;
  },

  async getAdminOverview() {
    await wait();
    return buildSampleAdmin();
  },
};

/** Demo-only: a deterministic template, labelled in the UI as not AI-generated. */
function templatePitch(b: Business, kind: Pitch["kind"], tone: "friendly" | "formal" | "direct"): Pitch {
  const audit = buildSampleAudit(b);
  const hi = tone === "formal" ? `Good day,` : tone === "direct" ? `Hi —` : `Hi there 👋`;
  const facts: string[] = [];
  let hook: string;
  if (b.website.status === "no_website") {
    hook = `I came across ${b.name} on Google${b.googleRating ? ` (${b.googleRating}★ from ${b.reviewCount} reviews — great work)` : ""} and couldn't find a website for you anywhere.`;
    facts.push("No website found across 4 sources");
  } else if (audit) {
    const worst = [...audit.categories].sort((x, y) => (x.score ?? 0) - (y.score ?? 0))[0];
    hook = `I ran a quick check on ${b.website.url?.replace("https://", "")} — it scores ${audit.overallScore}/100 overall, with ${worst.label.toLowerCase()} the weakest area (${worst.score}/100).`;
    facts.push(`Audit overall ${audit.overallScore}/100`, `${worst.label}: ${worst.score}/100`);
  } else {
    hook = `I was looking at ${b.name}'s online presence in ${b.city}.`;
  }
  if (b.googleRating) facts.push(`Google rating ${b.googleRating}`);
  facts.push(`${b.category} in ${b.city}`);

  const value = `Most ${b.category.toLowerCase()} customers in ${b.city} search on their phones before they call. A fast, mobile-first site with click-to-call and directions usually turns that search traffic into bookings.`;
  const bodies: Record<Pitch["kind"], string> = {
    whatsapp: `${hi}\n\n${hook}\n\n${value}\n\nWould you be open to a 10-minute call this week? I can share a free mock-up first.`,
    email: `${hi}\n\n${hook}\n\n${value}\n\nI've put together a short summary of what I found and what I'd change first. Happy to send it over, or walk you through it on a quick call.\n\nBest regards,\n[Your name]`,
    intro: `${hook} I help ${b.category.toLowerCase()} businesses in ${b.city} get more calls and bookings from their website.`,
    proposal: `Website redesign proposal — ${b.name}\n\n1. Current situation\n${hook}\n\n2. Goals\n• Mobile-first layout that loads in under 2.5s\n• Clear calls-to-action: call, WhatsApp, directions\n• Local SEO: LocalBusiness schema, Google profile alignment\n\n3. Scope\n• 5-page site (Home, About, Services/Menu, Gallery, Contact)\n• Copy refresh and photography guidance\n• Analytics and enquiry tracking\n\n4. Timeline\n3–4 weeks from kickoff.\n\n5. Next step\nA 20-minute call to confirm priorities.`,
  };
  return {
    kind,
    businessId: b.id,
    subject: kind === "email" ? `Quick idea for ${b.name}'s website` : undefined,
    body: bodies[kind],
    generatedAt: new Date().toISOString(),
    basedOn: facts,
  };
}
