/** Public, non-secret configuration only. Never put service-role keys here. */
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  /** "demo" (default) uses fictional sample data; "live" uses the backend adapter. */
  dataMode: (process.env.NEXT_PUBLIC_LOCALLEAD_DATA_MODE === "live" ? "live" : "demo") as "demo" | "live",
};

export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey);
