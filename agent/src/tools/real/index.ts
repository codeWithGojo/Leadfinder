/**
 * Real tool implementations, swapped in one at a time as they are built.
 * Anything not real yet comes from the fake tools.
 */
import { createFakeTools, type FakeToolOptions } from "../fake";
import type { ToolImplementations } from "../registry";
import { createVerifyWebsite, type VerifyOptions } from "./verify-website";
import { createAuditWebsite, type AuditOptions } from "./audit-website";
import { defaultWebDeps, type WebDeps } from "./http";

export { createVerifyWebsite, matchBusiness, looksParked, pageText, isKnownThirdParty, looksLikeListingPage, THIRD_PARTY_HOSTS } from "./verify-website";
export type { VerifyDeps, VerifyOptions } from "./verify-website";
export { createAuditWebsite, readPage, buildChecks, assemble, runPageSpeed, type AuditOptions, type PageFacts } from "./audit-website";
export { isPrivateAddress, safeFetch, realTls, defaultWebDeps, type WebDeps, type TlsInfo } from "./http";

export interface ToolSetOptions {
  fake?: FakeToolOptions;
  /** Network for all real tools (tests pass a fake internet). */
  deps?: WebDeps;
  verify?: { deps?: WebDeps; options?: VerifyOptions };
  audit?: AuditOptions;
}

/** Fake tools with every finished real tool plugged in. Real now: verify_website, audit_website. */
export function createToolSet(o: ToolSetOptions = {}): ToolImplementations {
  const deps = o.deps ?? defaultWebDeps;
  return {
    ...createFakeTools(o.fake),
    verify_website: createVerifyWebsite(o.verify?.deps ?? deps, o.verify?.options),
    audit_website: createAuditWebsite(deps, o.audit),
  };
}
