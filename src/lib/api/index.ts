import { env } from "@/lib/env";
import { hasDemoCookie } from "@/lib/demo";
import type { LocalLeadApi } from "./contract";
import { liveApi } from "./live";
import { mockApi } from "./mock";

/**
 * Picks the adapter per call: sample data in demo mode or for a demo session
 * (logged-out visitors via /demo), otherwise the live backend adapter.
 */
export const api: LocalLeadApi = new Proxy({} as LocalLeadApi, {
  get(_t, key: keyof LocalLeadApi) {
    const impl = env.dataMode === "live" && !hasDemoCookie() ? liveApi : mockApi;
    return impl[key];
  },
});
export { ContractPendingError } from "./contract";
export type { LocalLeadApi } from "./contract";
