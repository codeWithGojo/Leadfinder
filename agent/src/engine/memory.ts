/**
 * Research memory: everything the agent has learned during one job.
 *
 * In-memory for now. The plan is to back this with Supabase tables
 * (businesses, evidence, audits, research_jobs) so a job can resume after a
 * restart. Every read/write goes through this class, so swapping the storage
 * later doesn't touch the orchestrator or the tools.
 */
import type { Business, EvidenceItem, ResearchStage, WebsiteAudit } from "../../../src/types/index";
import type { Candidate } from "../tools/schemas";
import type { UrlCheck } from "./verify";
import type { z } from "zod";
import type { searchOutput, socialsOutput } from "../tools/schemas";

/** Raw findings per business, kept so the verdict can be explained later. */
export interface BusinessNotes {
  candidate: Candidate;
  search?: z.infer<typeof searchOutput>;
  socials?: z.infer<typeof socialsOutput>;
  checks: UrlCheck[];
  evidence: EvidenceItem[];
  /** Last stage this business finished, so a resumed job can skip done work. */
  completedStage: ResearchStage | null;
  failures: string[];
}

export class ResearchMemory {
  readonly businesses = new Map<string, Business>();
  readonly notes = new Map<string, BusinessNotes>();
  readonly audits = new Map<string, WebsiteAudit>();
  readonly qualified = new Set<string>();

  addCandidate(c: Candidate): Business {
    const b: Business = {
      id: c.placeId,
      name: c.name,
      category: c.category,
      city: c.city,
      country: c.country,
      address: c.address,
      coordinates: c.coordinates,
      phone: c.phone,
      email: null,
      googleRating: c.googleRating,
      reviewCount: c.reviewCount,
      website: {
        status: "needs_verification",
        url: null,
        confidence: "low",
        sourcesInvestigated: [],
        evidence: [],
        alternativeDomains: [],
        verifiedAt: null,
      },
      digitalPresenceScore: null,
      opportunityScore: null,
      researchConfidence: "low",
      socials: [],
      lastInvestigatedAt: null,
      hasAudit: false,
      saved: false,
    };
    this.businesses.set(b.id, b);
    this.notes.set(b.id, { candidate: c, checks: [], evidence: [], completedStage: null, failures: [] });
    return b;
  }

  /** Throws if the model or a tool refers to a business we never discovered. */
  get(id: string): { business: Business; notes: BusinessNotes } {
    const business = this.businesses.get(id);
    const notes = this.notes.get(id);
    if (!business || !notes) throw new Error(`Unknown business id "${id}"`);
    return { business, notes };
  }

  all(): Business[] {
    return [...this.businesses.values()];
  }
}
