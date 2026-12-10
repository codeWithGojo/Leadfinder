import type {
  Account,
  AdminOverview,
  Business,
  DashboardStats,
  LeadFilters,
  LeadNote,
  LeadPriority,
  LeadStatus,
  OutreachEntry,
  Paged,
  Pitch,
  PitchKind,
  ResearchJob,
  ResearchSettings,
  SavedLead,
  WebsiteAudit,
} from "@/types";

/**
 * LocalLeadApi — the single seam between UI and backend.
 *
 * Every page/hook talks to this interface only. Two implementations exist:
 *  - mockApi  (src/lib/api/mock.ts): development sample data, clearly labelled in the UI.
 *  - liveApi  (src/lib/api/live.ts): Supabase / agent backend. Methods throw
 *    ContractPendingError until the backend team confirms each endpoint.
 *
 * Kept free of React, Next.js and browser-only APIs so the Chrome side panel
 * can reuse it.
 */
export interface LocalLeadApi {
  readonly mode: "demo" | "live";

  getDashboardStats(): Promise<DashboardStats>;

  listBusinesses(filters: LeadFilters): Promise<Paged<Business>>;
  getBusiness(id: string): Promise<Business | null>;
  getFacets(): Promise<{ countries: string[]; cities: string[]; categories: string[] }>;
  setSaved(businessId: string, saved: boolean): Promise<void>;

  getAudit(businessId: string): Promise<WebsiteAudit | null>;
  requestAudit(businessId: string): Promise<{ jobId: string }>;

  listResearchJobs(): Promise<ResearchJob[]>;
  getResearchJob(id: string): Promise<ResearchJob | null>;
  startResearch(settings: ResearchSettings): Promise<ResearchJob>;
  pauseResearch(id: string): Promise<ResearchJob>;
  resumeResearch(id: string): Promise<ResearchJob>;
  cancelResearch(id: string): Promise<ResearchJob>;

  listSavedLeads(): Promise<SavedLead[]>;
  updateLead(
    id: string,
    patch: Partial<Pick<SavedLead, "status" | "priority" | "followUpAt">>,
  ): Promise<SavedLead>;
  addLeadNote(id: string, body: string): Promise<LeadNote>;
  addOutreach(id: string, entry: Omit<OutreachEntry, "id" | "at">): Promise<OutreachEntry>;
  removeLead(id: string): Promise<void>;

  generatePitch(businessId: string, kind: PitchKind, tone: "friendly" | "formal" | "direct"): Promise<Pitch>;

  getAccount(): Promise<Account>;
  getAdminOverview(): Promise<AdminOverview>;
}

export class ContractPendingError extends Error {
  constructor(method: string) {
    super(
      `"${method}" is not connected yet. The backend contract for this endpoint is pending — see docs/INTEGRATION.md.`,
    );
    this.name = "ContractPendingError";
  }
}

export type { LeadStatus, LeadPriority };
