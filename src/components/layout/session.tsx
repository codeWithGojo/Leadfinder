"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";

export interface SessionUser {
  name: string;
  email: string;
  demo: boolean;
}

const Ctx = createContext<{ user: SessionUser | null; signOut: () => Promise<void> }>({ user: null, signOut: async () => {} });

const DEMO: SessionUser = { name: "Demo User", email: "demo@locallead.dev", demo: true };

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(isSupabaseConfigured ? null : DEMO);
  const router = useRouter();

  useEffect(() => {
    const sb = getSupabaseBrowser();
    if (!sb) return;
    sb.auth.getUser().then(({ data }) => {
      const u = data.user;
      if (u) setUser({ name: (u.user_metadata?.full_name as string) ?? u.email?.split("@")[0] ?? "Account", email: u.email ?? "", demo: false });
    });
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => {
      const u = s?.user;
      setUser(u ? { name: (u.user_metadata?.full_name as string) ?? u.email?.split("@")[0] ?? "Account", email: u.email ?? "", demo: false } : null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await getSupabaseBrowser()?.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return <Ctx.Provider value={{ user, signOut }}>{children}</Ctx.Provider>;
}

export const useSession = () => useContext(Ctx);
