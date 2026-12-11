/**
 * Tool contracts: what goes into and comes out of each of the 8 agent tools.
 *
 * These are the shapes to agree with the backend developers. Whoever builds a
 * real tool (Places API, website checker, Lighthouse runner...) only has to
 * accept the input schema and return the output schema; the engine validates
 * both sides on every call.
 *
 * Model-facing tools take IDs, not whole objects: the engine looks the
 * business up in research memory, so the model can't pass in invented data.
 */
import { z } from "zod";

/* ---------- shared pieces ---------- */

export const isoDate = z.string().datetime();
export const confidence = z.enum(["high", "medium", "low"]);
export const websiteStatus = z.enum(["no_website", "needs_improvement", "good", "needs_verification"]);
export const socialNetwork = z.enum(["facebook", "instagram", "x", "linkedin", "tiktok", "youtube"]);

/** One business as discovery returns it, before any investigation. */
export const candidateSchema = z.object({
  placeId: z.string().min(1),
  name: z.string().min(1),
  category: z.string(),
  address: z.string().nullable(),
  city: z.string(),
  country: z.string(),
  coordinates: z.object({ lat: z.number(), lng: z.number() }).nullable(),
  phone: z.string().nullable(),
  googleRating: z.number().min(0).max(5).nullable(),
  reviewCount: z.number().int().min(0).nullable(),
  /** The website field on the Maps listing. Empty is NOT proof of no website. */
  listedWebsite: z.string().url().nullable(),
});
export type Candidate = z.infer<typeof candidateSchema>;

export const socialProfileSchema = z.object({
  network: socialNetwork,
  url: z.string().url(),
  followers: z.number().int().nullable(),
  lastPostAt: isoDate.nullable(),
});

/* ---------- 1. discover_businesses ---------- */

export const discoverInput = z.object({
  location: z.string().min(2),
  category: z.string().min(2),
  limit: z.number().int().min(1).max(60),
  pageToken: z.string().nullable().default(null),
});
export const discoverOutput = z.object({
  businesses: z.array(candidateSchema),
  nextPageToken: z.string().nullable(),
});

/* ---------- 2. search_business_online ---------- */

export const searchInput = z.object({
  businessId: z.string(),
  /** Custom query (the AI investigator writes its own). Default: name + city + phone. */
  query: z.string().min(2).max(200).optional(),
});
export const searchOutput = z.object({
  results: z.array(z.object({ title: z.string(), url: z.string().url(), snippet: z.string() })),
  /** Domains in the results that look like the business's own site. */
  possibleOfficialDomains: z.array(z.string()),
});

/* ---------- 3. verify_website ---------- */

export const verifyInput = z.object({ businessId: z.string(), url: z.string().url() });
export const verifyOutput = z.object({
  url: z.string(),
  reachable: z.boolean(),
  httpStatus: z.number().int().nullable(),
  finalUrl: z.string().nullable(),
  https: z.boolean(),
  /** Domain-parking or "coming soon" page. */
  parked: z.boolean(),
  /** Is this the business's OWN site? ("no" for someone else's site, or a listing about them on another site) */
  belongsToBusiness: z.enum(["yes", "no", "unknown"]),
  /** A page about the business on a directory, social, review or delivery site. Not their own website. */
  thirdPartyPage: z.boolean().default(false),
});
export type VerifyResult = z.infer<typeof verifyOutput>;

/* ---------- 4. find_social_profiles ---------- */

export const socialsInput = z.object({ businessId: z.string() });
export const socialsOutput = z.object({
  profiles: z.array(socialProfileSchema),
  /** Website links found in social bios ("link in bio"). */
  websiteLinks: z.array(z.string().url()),
});

/* ---------- 5. audit_website ---------- */

const findingOrigin = z.enum(["measured", "ai"]);
export const auditSchema = z.object({
  id: z.string(),
  businessId: z.string(),
  url: z.string(),
  overallScore: z.number().min(0).max(100).nullable(),
  createdAt: isoDate,
  categories: z.array(
    z.object({
      key: z.enum(["design_ux", "mobile", "performance", "seo", "security", "conversion", "functionality"]),
      label: z.string(),
      score: z.number().min(0).max(100).nullable(),
      origin: findingOrigin,
      findings: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          detail: z.string(),
          severity: z.enum(["pass", "warning", "critical"]),
          origin: findingOrigin,
          recommendation: z.string().optional(),
        }),
      ),
    }),
  ),
  metrics: z.array(z.object({ label: z.string(), value: z.string(), target: z.string(), ok: z.boolean() })),
  redesignOpportunity: z.object({ level: z.enum(["high", "medium", "low"]), summary: z.string() }),
});
export const auditInput = z.object({ businessId: z.string(), url: z.string().url() });
export const auditOutput = auditSchema;

/* ---------- 6. calculate_opportunity_score (deterministic) ---------- */

export const scoreInput = z.object({ businessId: z.string() });
export const scoreOutput = z.object({
  total: z.number().min(0).max(100),
  factors: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      weight: z.number(),
      points: z.number(),
      applies: z.boolean(),
      fact: z.string(),
      source: z.string(),
      origin: z.enum(["measured", "research", "ai"]),
    }),
  ),
});

/* ---------- 7. generate_sales_pitch ---------- */

export const pitchInput = z.object({
  businessId: z.string(),
  service: z.enum(["new_website", "redesign", "seo", "booking", "ecommerce", "gbp"]),
  tone: z.enum(["friendly", "formal", "direct"]),
});
export const pitchOutput = z.object({
  businessId: z.string(),
  service: pitchInput.shape.service,
  tone: pitchInput.shape.tone,
  subject: z.string(),
  whatsapp: z.string(),
  email: z.string(),
  sms: z.string(),
  generatedAt: isoDate,
  /** Verified facts the drafts rely on. Must not be empty. */
  basedOn: z.array(z.string()).min(1),
});

/* ---------- 8. save_qualified_lead ---------- */

export const saveLeadInput = z.object({ jobId: z.string(), businessId: z.string(), reason: z.string().min(3) });
export const saveLeadOutput = z.object({ saved: z.boolean(), businessId: z.string() });

/* ---------- research settings (validated when a job starts) ---------- */

export const researchSettingsSchema = z.object({
  objective: z.string().default(""),
  location: z.string().min(2),
  category: z.string().min(2),
  targetCount: z.number().int().min(1).max(200),
  depth: z.enum(["quick", "standard", "deep"]),
  runAudits: z.boolean(),
});
