/**
 * Live adapter — Supabase + AI-agent backend.
 *
 * Intentionally unimplemented: the backend schema and agent endpoints have not
 * been shared yet, and this frontend must not invent them. Each method rejects
 * with ContractPendingError so the UI renders its real error state instead of
 * fake data. Implement method-by-method once docs/INTEGRATION.md is agreed.
 */
import { ContractPendingError, type LocalLeadApi } from "./contract";

const pending = (name: string) => async () => {
  throw new ContractPendingError(name);
};

export const liveApi: LocalLeadApi = {
  mode: "live",
  getDashboardStats: pending("getDashboardStats"),
  listBusinesses: pending("listBusinesses"),
  getBusiness: pending("getBusiness"),
  getFacets: async () => ({ countries: [], cities: [], categories: [] }),
  setSaved: pending("setSaved"),
  getAudit: pending("getAudit"),
  requestAudit: pending("requestAudit"),
  listResearchJobs: pending("listResearchJobs"),
  getResearchJob: pending("getResearchJob"),
  startResearch: pending("startResearch"),
  pauseResearch: pending("pauseResearch"),
  resumeResearch: pending("resumeResearch"),
  cancelResearch: pending("cancelResearch"),
  listSavedLeads: pending("listSavedLeads"),
  updateLead: pending("updateLead"),
  addLeadNote: pending("addLeadNote"),
  addOutreach: pending("addOutreach"),
  removeLead: pending("removeLead"),
  dismissBusinesses: pending("dismissBusinesses"),
  restoreBusinesses: pending("restoreBusinesses"),
  bulkSetLeadStatus: pending("bulkSetLeadStatus"),
  listPitchTemplates: pending("listPitchTemplates"),
  savePitchTemplate: pending("savePitchTemplate"),
  resetPitchTemplate: pending("resetPitchTemplate"),
  generatePitches: pending("generatePitches"),
  getAccount: pending("getAccount"),
  getAdminOverview: pending("getAdminOverview"),
};
