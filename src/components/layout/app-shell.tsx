"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Bell, ChevronsLeft, FlaskConical, Keyboard, LogOut, Menu, Search, Settings, User, X } from "lucide-react";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { NAV } from "@/components/navigation/nav";
import { Logo } from "./logo";
import { useSession } from "./session";
import { Dropdown } from "@/components/ui/dropdown";
import { api } from "@/lib/api";
import { cn, fmtDate } from "@/lib/utils";
import { useQuery } from "@/hooks/use-query";
import { useSampleData } from "@/hooks/use-sample-data";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { KeyboardShortcuts } from "./shortcuts";
import { isSupabaseConfigured } from "@/lib/env";

/** Reads the pathname inside Suspense so dynamic routes can still prerender. */
function NavList(props: { collapsed?: boolean; onNavigate?: () => void }) {
  return (
    <Suspense fallback={<NavItems {...props} path="" />}>
      <LiveNav {...props} />
    </Suspense>
  );
}
function LiveNav(props: { collapsed?: boolean; onNavigate?: () => void }) {
  return <NavItems {...props} path={usePathname()} />;
}

function NavItems({ collapsed, onNavigate, path }: { collapsed?: boolean; onNavigate?: () => void; path: string }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-6">
      {NAV.map((g) => (
        <div key={g.group}>
          {!collapsed && <p className="mb-2 px-3 text-[11px] font-medium uppercase tracking-[0.14em] text-subtle">{g.group}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const active = path === it.href || path.startsWith(`${it.href}/`);
              const Icon = it.icon;
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    onClick={onNavigate}
                    title={collapsed ? it.label : undefined}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm transition-colors",
                      active ? "text-fg" : "text-muted hover:bg-fg/[0.035] hover:text-fg",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 rounded-xl border border-line-strong bg-gradient-to-r from-fg/[0.07] to-fg/[0.02] shadow-glow"
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      />
                    )}
                    {active && <span className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-accent" />}
                    <Icon className={cn("relative h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110", active && "text-brand")} />
                    {!collapsed && <span className="relative">{it.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function UsageCard() {
  const { data } = useQuery("account", () => api.getAccount());
  const credits = data?.usage.find((u) => u.key === "research_credits");
  return (
    <Link href="/settings#usage" className="glass block rounded-2xl p-3.5 transition-colors hover:border-fg/15">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted">Research runs used</span>
        <span className="tabular text-fg">{credits ? `${credits.used} / ${credits.limit}` : "—"}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-fg/[0.06]" role="meter" aria-label="Research runs used" aria-valuemin={0} aria-valuemax={credits?.limit ?? 100} aria-valuenow={credits?.used ?? 0}>
        <div className="h-full rounded-full bg-gradient-to-r from-accent-dim to-accent transition-[width] duration-700" style={{ width: credits ? `${(credits.used / credits.limit) * 100}%` : "0%" }} />
      </div>
      <p className="mt-2 text-[11px] text-subtle">{data ? `${data.plan.name} plan · renews ${fmtDate(data.plan.renewsAt, { day: "numeric", month: "short" })}` : "Loading usage…"}</p>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const sample = useSampleData();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const { user, signOut } = useSession();
  const router = useRouter();
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.body.style.overflow = mobile ? "hidden" : "";
  }, [mobile]);

  return (
    <div className="flex min-h-dvh bg-bg">
      {/* Desktop sidebar */}
      <aside className={cn("sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface/60 px-3 py-5 transition-[width] duration-200 ease-out lg:flex", collapsed ? "w-[76px]" : "w-[252px]")}>
        <div className={cn("mb-8 flex items-center px-2", collapsed ? "justify-center" : "justify-between")}>
          <Link href="/dashboard" aria-label="LocalLead AI home">
            <Logo withText={!collapsed} />
          </Link>
          {!collapsed && (
            <button onClick={() => setCollapsed(true)} aria-label="Collapse sidebar" className="rounded-lg p-1.5 text-subtle hover:bg-fg/5 hover:text-fg">
              <ChevronsLeft className="h-4 w-4" />
            </button>
          )}
        </div>
        {collapsed && (
          <button onClick={() => setCollapsed(false)} aria-label="Expand sidebar" className="mx-auto mb-4 rounded-lg p-1.5 text-subtle hover:bg-fg/5 hover:text-fg">
            <ChevronsLeft className="h-4 w-4 rotate-180" />
          </button>
        )}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-1">
          <NavList collapsed={collapsed} />
        </div>
        {!collapsed && <UsageCard />}
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobile && (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <motion.div className="absolute inset-0 bg-scrim backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobile(false)} />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-y-0 left-0 flex w-[280px] flex-col border-r border-line bg-surface px-4 py-5"
              aria-label="Mobile navigation"
            >
              <div className="mb-8 flex items-center justify-between px-1">
                <Logo />
                <button onClick={() => setMobile(false)} aria-label="Close menu" className="rounded-lg p-1.5 text-muted hover:bg-fg/5">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-2">
                <NavList onNavigate={() => setMobile(false)} />
              </div>
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="text-xs text-subtle">Theme</span>
                <ThemeSwitcher compact />
              </div>
              <UsageCard />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-line bg-bg/75 backdrop-blur-xl">
          {sample && (
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-b border-line bg-info/[0.07] px-4 py-1.5 text-center text-xs text-info">
              <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span><strong className="font-semibold">Demo mode</strong> — every business, audit and research run here is fictional sample data.</span>
              {user?.demo && isSupabaseConfigured && (
                <Link href="/login" className="font-medium underline underline-offset-2 hover:text-fg">Sign in for real data</Link>
              )}
            </div>
          )}
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button onClick={() => setMobile(true)} aria-label="Open menu" className="-ml-1 grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-fg/5 lg:hidden">
              <Menu className="h-5 w-5" />
            </button>
            <form
              role="search"
              className="relative max-w-md flex-1"
              onSubmit={(e) => {
                e.preventDefault();
                const q = search.current?.value.trim() ?? "";
                router.push(`/leads${q ? `?q=${encodeURIComponent(q)}` : ""}`);
              }}
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
              <input
                ref={search}
                aria-label="Search businesses"
                placeholder="Search businesses, cities, categories…"
                className="h-11 w-full rounded-xl border border-line bg-fg/[0.025] pl-9 pr-14 sm:h-10 text-sm placeholder:text-subtle transition-colors focus:border-brand/40 focus:outline-none"
              />
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-line px-1.5 py-0.5 text-[10px] text-subtle sm:block">/</kbd>
            </form>
            <div className="ml-auto flex items-center gap-1.5">
              <ThemeSwitcher className="hidden md:inline-flex" compact />
              <Link href="/research" aria-label="Research activity" className="relative hidden rounded-xl p-2.5 sm:block text-muted transition-colors hover:bg-fg/5 hover:text-fg">
                <Bell className="h-[18px] w-[18px]" />
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent" />
              </Link>
              <Dropdown
                label="Account menu"
                trigger={
                  <span className="flex min-h-11 items-center gap-2.5 rounded-xl py-1 pl-1 pr-2 transition-colors hover:bg-fg/5">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-[13px] font-semibold text-accent-fg">
                      {(user?.name ?? "?").slice(0, 1).toUpperCase()}
                    </span>
                    <span className="hidden text-left text-[13px] leading-tight sm:block">
                      <span className="block font-medium">{user?.name ?? "Loading…"}</span>
                      <span className="block text-subtle">{user?.demo ? "Demo session" : user?.email}</span>
                    </span>
                  </span>
                }
                items={[
                  { label: "Profile", icon: <User />, onSelect: () => router.push("/settings") },
                  { label: "Settings", icon: <Settings />, onSelect: () => router.push("/settings#account") },
                  { label: "Keyboard shortcuts", icon: <Keyboard />, onSelect: () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "?" })) },
                  { label: user?.demo ? "Exit demo" : "Log out", icon: <LogOut />, onSelect: () => void signOut(), danger: true },
                ]}
              />
            </div>
          </div>
        </header>
        <KeyboardShortcuts searchRef={search} />
        <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
