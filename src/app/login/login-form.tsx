"use client";
import Link from "next/link";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowRight, FlaskConical, Lock, Mail } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { Prism } from "@/components/motion/prism";
import { TiltCard } from "@/components/motion/tilt-card";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/dashboard";
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    const sb = getSupabaseBrowser();
    if (!sb) return setError("Authentication is not configured. Use demo mode below.");
    setBusy(true);
    const res = mode === "signin" ? await sb.auth.signInWithPassword({ email, password }) : await sb.auth.signUp({ email, password });
    setBusy(false);
    if (res.error) return setError(res.error.message);
    if (mode === "signup" && !res.data.session) return setInfo("Check your inbox to confirm your email, then sign in.");
    router.replace(next.startsWith("/") ? next : "/dashboard");
    router.refresh();
  };

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-10">
      <Prism intensity={0.8} />
      <main id="main" className="relative w-full max-w-[400px]">
        <div className="mb-8 flex items-center justify-between">
          <Link href="/" aria-label="LocalLead AI home" className="inline-flex min-h-11 items-center rounded-xl"><Logo /></Link>
          <ThemeSwitcher compact />
        </div>
        <TiltCard max={4} className="glass rounded-[22px] bg-surface/70 p-7">
          <h1 className="text-xl font-semibold tracking-tight">{mode === "signin" ? "Welcome back" : "Create your account"}</h1>
          <p className="mt-1 text-sm text-muted">{mode === "signin" ? "Sign in to your prospecting workspace." : "Start finding businesses that need you."}</p>

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" icon={<Mail />} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@studio.com" />
            </div>
            <div>
              <Label htmlFor="password" hint="Min. 8 characters">Password</Label>
              <Input id="password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} icon={<Lock />} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>
            {error && <p role="alert" className="rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 text-[13px] text-danger">{error}</p>}
            {info && <p role="status" className="rounded-lg border border-brand/25 bg-brand/10 px-3 py-2 text-[13px] text-brand">{info}</p>}
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy} disabled={!isSupabaseConfigured}>
              {mode === "signin" ? "Sign in" : "Create account"} <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {isSupabaseConfigured ? (
            <p className="mt-5 text-center text-[13px] text-muted">
              {mode === "signin" ? "New to LocalLead?" : "Already have an account?"}{" "}
              <button type="button" className="min-h-11 text-fg underline-offset-4 hover:underline" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>
                {mode === "signin" ? "Create an account" : "Sign in"}
              </button>
            </p>
          ) : (
            <div className="mt-6 rounded-xl border border-info/20 bg-info/[0.06] p-4">
              <p className="flex items-center gap-2 text-[13px] font-medium text-info"><FlaskConical className="h-4 w-4" /> Supabase is not configured</p>
              <p className="mt-1 text-[13px] text-muted">Add the keys from <code className="text-fg">.env.example</code> to enable sign-in. Until then you can explore with fictional sample data.</p>
            </div>
          )}
          <div className="mt-5 flex items-center gap-3 text-xs text-subtle"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
          <a href="/demo" className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line-strong text-sm font-medium transition-colors duration-150 hover:bg-fg/[0.04]">
            <FlaskConical className="h-4 w-4 text-info" aria-hidden /> Explore the demo with sample data
          </a>
        </TiltCard>
      </main>
    </div>
  );
}
