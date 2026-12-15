/**
 * Demo adapter. Uses fictional sample data and a deterministic, time-based
 * research *simulation*. The UI labels everything from here as demo data —
 * it never claims real research happened.
 */
import type {
  Business,
  LeadFilters,
  PitchTemplate,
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
import { DEFAULT_PITCH_TEMPLATES } from "@/config/pitch-templates";
import { pitchVariables, renderTemplate } from "@/lib/pitch";

// Small simulated latency so loading states are exercised, without making the demo feel slow.
const wait = (ms = 80 + Math.random() * 100) => new Promise((r) => setTimeout(r, ms));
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
  save(key, v);
  return v;
}
function save<T>(key: string, v: T) {
  try {
    if (hasStorage()) localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* quota or privacy mode — demo keeps working in memory for this page */
  }
}

const K = { leads: "ll.demo.leads.v3", jobs: "ll.demo.jobs.v3", dismissed: "ll.demo.dismissed.v1", templates: "ll.demo.templates.v1" };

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
  let cities = CITY_NAMES.filter((c) => text.includes(c.toLowerCase()));
  // A country with no city ("dentists in Kenya") means every sample city in that country.
  if (!cities.length) {
    const countries = COUNTRY_NAMES.filter((c) => text.includes(c.toLowerCase()));
    cities = [...new Set(SAMPLE_BUSINESSES.filter((b) => countries.includes(b.country)).map((b) => b.city))];
  }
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
  return load(K.leads, () => buildSampleSavedLeads(SAMPLE_BUSINESSES, Date.now()));
}

const dismissed = () => new Set(load<string[]>(K.dismissed, () => []));

function templates(): PitchTemplate[] {
  const saved = load<PitchTemplate[]>(K.templates, () => []);
  return DEFAULT_PITCH_TEMPLATES.map((d) => saved.find((x) => x.service === d.service) ?? d);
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
    const hidden = dismissed();
    const status = new Map(leads().map((l) => [l.businessId, l.status]));
    let items = SAMPLE_BUSINESSES.filter(
      (b) => !hidden.has(b.id) && (!jobIds || jobIds.has(b.id)),
    ).filter(
      (b) =>
        (!q || `${b.name} ${b.category} ${b.city} ${b.phone ?? ""}`.toLowerCase().includes(q)) &&
        (!f.country || b.country === f.country) &&
        (!f.city || b.city === f.city) &&
        (!f.category || b.category === f.category) &&
        (!f.websiteStatus || b.website.status === f.websiteStatus) &&
        (b.opportunityScore ?? 0) >= f.minOpportunity &&
        (b.digitalPresenceScore ?? 0) >= f.minPresence &&
        (!f.confidence || b.researchConfidence === f.confidence) &&
        (!f.leadStatus || (f.leadStatus === "unsaved" ? !status.has(b.id) : status.get(b.id) === f.leadStatus)),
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

  async dismissBusinesses(ids) {
    await wait(120);
    save(K.dismissed, [...new Set([...dismissed(), ...ids])]);
  },

  async restoreBusinesses(ids) {
    const drop = new Set(ids);
    save(K.dismissed, [...dismissed()].filter((id) => !drop.has(id)));
  },

  async bulkSetLeadStatus(businessIds, status) {
    await wait(150);
    const list = leads();
    const now = new Date().toISOString();
    for (const businessId of businessIds) {
      const l = list.find((x) => x.businessId === businessId);
      if (l) l.status = status;
      else list.unshift({ id: uid("lead"), businessId, status, priority: "medium", followUpAt: null, notes: [], outreach: [], createdAt: now });
    }
    save(K.leads, list);
  },

  async listPitchTemplates() {
    await wait(120);
    return templates();
  },

  async savePitchTemplate(t) {
    await wait(150);
    const next = { ...t, custom: true, updatedAt: new Date().toISOString() };
    save(K.templates, [...templates().filter((x) => x.custom && x.service !== t.service), next]);
    return next;
  },

  async resetPitchTemplate(service) {
    save(K.templates, templates().filter((x) => x.custom && x.service !== service));
    return DEFAULT_PITCH_TEMPLATES.find((d) => d.service === service)!;
  },

  async generatePitches(businessId, service, tone) {
    await wait(700);
    const b = SAMPLE_BUSINESSES.find((x) => x.id === businessId);
    if (!b) throw new Error("Business not found");
    const tpl = templates().find((x) => x.service === service) ?? DEFAULT_PITCH_TEMPLATES[0];
    const { vars, basedOn } = pitchVariables(b, b.website.status === "no_website" ? null : buildSampleAudit(b), tone);
    return { businessId, service, tone, ...renderTemplate(tpl, vars), generatedAt: new Date().toISOString(), basedOn };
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
