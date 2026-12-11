/**
 * Real tool implementations, swapped in one at a time as they are built.
 * Anything not real yet comes from the fake tools.
 */
import { createFakeTools, type FakeToolOptions } from "../fake";
import type { ToolImplementations } from "../registry";
import { createVerifyWebsite, defaultDeps, type VerifyDeps, type VerifyOptions } from "./verify-website";

export { createVerifyWebsite, isPrivateAddress, matchBusiness, looksParked, pageText } from "./verify-website";
export type { VerifyDeps, VerifyOptions } from "./verify-website";

export interface ToolSetOptions {
  fake?: FakeToolOptions;
  verify?: { deps?: VerifyDeps; options?: VerifyOptions };
}

/** Fake tools with every finished real tool plugged in. Currently real: verify_website. */
export function createToolSet(o: ToolSetOptions = {}): ToolImplementations {
  return {
    ...createFakeTools(o.fake),
    verify_website: createVerifyWebsite(o.verify?.deps ?? defaultDeps, o.verify?.options),
  };
}
