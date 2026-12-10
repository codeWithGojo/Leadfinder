import { env } from "@/lib/env";
import { liveApi } from "./live";
import { mockApi } from "./mock";

export const api = env.dataMode === "live" ? liveApi : mockApi;
export { ContractPendingError } from "./contract";
export type { LocalLeadApi } from "./contract";
