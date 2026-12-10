import { env, isSupabaseConfigured } from "@/lib/env";

/** Cookie set by /demo so logged-out visitors can explore the app with sample data. Not a credential. */
export const DEMO_COOKIE = "ll_demo";

export function hasDemoCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((c) => c === `${DEMO_COOKIE}=1`);
}

/** True when the UI is showing fictional sample data rather than the user's own. */
export function isSampleData(): boolean {
  return env.dataMode === "demo" || !isSupabaseConfigured || hasDemoCookie();
}

export function clearDemoCookie() {
  document.cookie = `${DEMO_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
}
