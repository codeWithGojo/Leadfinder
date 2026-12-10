/**
 * Shared domain types for the LocalLead frontend.
 *
 * STATUS: proposed contract. These shapes are the frontend's expectation of the
 * backend / AI-agent responses and must be reconciled with the backend team
 * before production (see docs/INTEGRATION.md). Keep them framework-agnostic so
 * the Chrome side-panel extension can import them unchanged.
 */

export type ISODate = string;

export type WebsiteStatus = "no_website" | "needs_improvement" | "good" | "needs_verification";

export type Confidence = "high" | "medium" | "low";

export interface EvidenceItem {
  source: string; // e.g. "Google Business Profile", "DNS lookup", "Facebook page"
  finding: string;
  supports: "has_website" | "no_website" | "inconclusive";
  checkedAt: ISODate;
}

export interface WebsiteVerification {
  status: WebsiteStatus;
  url: string | null;
  confidence: Confidence;
  sourcesInvestigated: string[];
  evidence: EvidenceItem[];
  alternativeDomains: string[];
  verifiedAt: ISODate | null;
}

export interface SocialProfile {
  network: "facebook" | "instagram" | "x" | "linkedin" | "tiktok" | "youtube";
  url: string;
  followers: number | null;
  lastPostAt: ISODate | null;
}

export interface Business {
  id: string;
  name: string;
  category: string;
  city: string;
  country: string;
  address: string | null;
  coordinates: { lat: number; lng: number } | null;
  phone: string | null;
  email: string | null;
  googleRating: number | null;
  reviewCount: number | null;
  website: WebsiteVerification;
  digitalPresenceScore: number | null; // 0–100
  opportunityScore: number | null; // 0–100
  researchConfidence: Confidence;
  socials: SocialProfile[];
  lastInvestigatedAt: ISODate | null;
  hasAudit: boolean;
  saved: boolean;
}

/* ---------------- Audit ---------------- */

export type AuditCategoryKey =
  | "design_ux"
  | "mobile"
  | "performance"
  | "seo"
  | "security"
  | "conversion"
  | "functionality";

/** "measured" = deterministic tool output (Lighthouse, headers, DNS). "ai" = model assessment. */
export type FindingOrigin = "measured" | "ai";

export interface AuditFinding {
  id: string;
  title: string;
  detail: string;
  severity: "pass" | "warning" | "critical";
  origin: FindingOrigin;
  recommendation?: string;
}

export interface AuditCategory {
  key: AuditCategoryKey;
  label: string;
  score: number | null; // null = could not be measured
  origin: FindingOrigin;
  findings: AuditFinding[];
}

export interface AuditMetric {
  label: string;
  value: string;
  target: string;
  ok: boolean;
}

export interface WebsiteAudit {
  id: string;
  businessId: string;
  url: string;
  overallScore: number | null;
  createdAt: ISODate;
  categories: AuditCategory[];
  metrics: AuditMetric[];
  redesignOpportunity: { level: "high" | "medium" | "low"; summary: string };
}

/* ---------------- Research jobs ---------------- */

export type ResearchJobStatus = "idle" | "queued" | "processing" | "paused" | "completed" | "failed";

export type ResearchStage =
  | "planning"
  | "discovering"
  | "investigating"
  | "verifying"
  | "auditing"
  | "ranking"
  | "done";

export interface ResearchSettings {
  objective: string;
  location: string;
  category: string;
  targetCount: number;
  depth: "quick" | "standard" | "deep";
  runAudits: boolean;
}

export interface ResearchCounts {
  discovered: number;
  investigated: number;
  verified: number;
  audited: number;
  remaining: number;
}

export interface ResearchEvent {
  id: string;
  at: ISODate;
  stage: ResearchStage;
  message: string;
  businessName?: string;
  kind: "info" | "found" | "verified" | "audit" | "warning" | "error";
}

export interface ResearchJob {
  id: string;
  settings: ResearchSettings;
  status: ResearchJobStatus;
  stage: ResearchStage;
  counts: ResearchCounts;
  events: ResearchEvent[];
  createdAt: ISODate;
  updatedAt: ISODate;
  error: string | null;
  resultBusinessIds: string[];
}

/* ---------------- CRM ---------------- */

export type LeadStatus = "new" | "contacted" | "replied" | "meeting" | "won" | "lost";
export type LeadPriority = "high" | "medium" | "low";

export interface OutreachEntry {
  id: string;
  at: ISODate;
  channel: "whatsapp" | "email" | "sms" | "call" | "in_person";
  summary: string;
}

export interface LeadNote {
  id: string;
  at: ISODate;
  body: string;
}

export interface SavedLead {
  id: string;
  businessId: string;
  status: LeadStatus;
  priority: LeadPriority;
  followUpAt: ISODate | null;
  notes: LeadNote[];
  outreach: OutreachEntry[];
  createdAt: ISODate;
}

/* ---------------- Pitches ---------------- */

export type PitchChannel = "whatsapp" | "email" | "sms";
export type PitchTone = "friendly" | "formal" | "direct";
export type PitchService = "new_website" | "redesign" | "seo" | "booking" | "ecommerce" | "gbp";

/**
 * Editable outreach template for one service. Bodies use {{placeholders}}:
 * greeting, business, city, category, finding, rating_line, your_name, sign_off.
 */
export interface PitchTemplate {
  service: PitchService;
  label: string;
  subject: string;
  whatsapp: string;
  email: string;
  sms: string;
  /** true once the user has edited and saved it */
  custom: boolean;
  updatedAt: ISODate | null;
}

/** One drafted message per channel. Drafts only — sending always needs the user. */
export interface PitchSet {
  businessId: string;
  service: PitchService;
  tone: PitchTone;
  subject: string;
  whatsapp: string;
  email: string;
  sms: string;
  generatedAt: ISODate;
  /** verified facts the drafts rely on */
  basedOn: string[];
}

/* ---------------- Dashboard / account ---------------- */

export interface DashboardStats {
  discovered: number;
  qualified: number;
  noWebsite: number;
  needsImprovement: number;
  goodPresence: number;
  auditsCompleted: number;
  trend: { month: string; discovered: number; qualified: number }[];
}

export interface UsageMeter {
  key: "discoveries" | "audits" | "research_credits";
  label: string;
  used: number;
  limit: number;
}

export interface Invoice {
  id: string;
  date: ISODate;
  amount: number;
  currency: string;
  status: "paid" | "open" | "failed";
}

export interface Account {
  id: string;
  name: string;
  email: string;
  company: string | null;
  plan: { name: string; price: number; currency: string; renewsAt: ISODate };
  usage: UsageMeter[];
  invoices: Invoice[];
  integrations: { name: string; status: "connected" | "not_configured" | "error"; detail: string }[];
}

export interface AdminAuditLogEntry {
  id: string;
  at: ISODate;
  actor: string;
  action: string;
  target: string;
  outcome: "authorized" | "blocked" | "alert";
}

export interface AdminOverview {
  authorized: number;
  blocked: number;
  alerts: number;
  activeJobs: number;
  agentHealth: { name: string; status: "operational" | "degraded" | "down"; latencyMs: number | null }[];
  daily: { day: string; authorized: number; blocked: number }[];
  log: AdminAuditLogEntry[];
}

export interface LeadFilters {
  q: string;
  /** limit to the results of one research job */
  jobId: string;
  country: string;
  city: string;
  category: string;
  websiteStatus: WebsiteStatus | "";
  minOpportunity: number;
  minPresence: number;
  confidence: Confidence | "";
  /** CRM status of saved leads; "unsaved" = not in the pipeline */
  leadStatus: LeadStatus | "unsaved" | "";
  sort: "opportunity" | "presence" | "rating" | "name" | "recent";
  dir: "asc" | "desc";
  page: number;
  pageSize: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
