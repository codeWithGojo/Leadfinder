"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { loadSupabaseBrowser } from "@/lib/supabase/lazy";
import { isSupabaseConfigured } from "@/lib/env";
import { clearDemoCookie, hasDemoCookie } from "@/lib/demo";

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
    let cancelled = false;
    let unsubscribe = () => {};
    const toUser = (u: { email?: string; user_metadata?: Record<string, unknown> }): SessionUser => ({
      name: (u.user_metadata?.full_name as string) ?? u.email?.split("@")[0] ?? "Account",
      email: u.email ?? "",
      demo: false,
    });
    loadSupabaseBrowser().then((sb) => {
      if (!sb || cancelled) return;
      sb.auth.getUser().then(({ data }) => {
        if (cancelled) return;
        const u = data.user;
        if (!u && hasDemoCookie()) setUser(DEMO);
        if (u) setUser(toUser(u));
      });
      const { data: sub } = sb.auth.onAuthStateChange((_e, s) => {
        setUser(s?.user ? toUser(s.user) : hasDemoCookie() ? DEMO : null);
      });
      unsubscribe = () => sub.subscription.unsubscribe();
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const signOut = async () => {
    if (user?.demo) {
      clearDemoCookie();
      router.replace("/");
      router.refresh();
      return;
    }
    await (await loadSupabaseBrowser())?.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return <Ctx.Provider value={{ user, signOut }}>{children}</Ctx.Provider>;
}

export const useSession = () => useContext(Ctx);
