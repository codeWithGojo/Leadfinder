import { isSupabaseConfigured } from "@/lib/env";

/** Loads the browser client on demand. Used by the session provider (mounted on
 *  every page) so the Supabase SDK stays out of the landing page's bundle. */
export async function loadSupabaseBrowser() {
  if (!isSupabaseConfigured) return null;
  const { getSupabaseBrowser } = await import("./client");
  return getSupabaseBrowser();
}
