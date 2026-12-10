"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Bell, ChevronsLeft, FlaskConical, LogOut, Menu, Search, Settings, User, X } from "lucide-react";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { NAV } from "@/components/navigation/nav";
import { Logo } from "./logo";
import { useSession } from "./session";
import { Dropdown } from "@/components/ui/dropdown";
import { api } from "@/lib/api";
import { cn, fmtDate } from "@/lib/utils";
import { useQuery } from "@/hooks/use-query";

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
                      active ? "text-fg" : "text-muted hover:bg-white/[0.035] hover:text-fg",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 rounded-xl border border-line-strong bg-gradient-to-r from-white/[0.07] to-white/[0.02]"
                        transition={{ type: "spring", stiffness: 400, damping: 34 }}
                      />
                    )}
                    {active && <span className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-lime" />}
                    <Icon className={cn("relative h-[18px] w-[18px] shrink-0 transition-transform duration-300 group-hover:scale-110", active && "text-lime")} />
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
    <Link href="/settings#usage" className="glass block rounded-2xl p-3.5 transition-colors hover:border-white/15">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted">Research credits</span>
        <span className="tabular text-fg">{credits ? `${credits.used} / ${credits.limit}` : "—"}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <div className="h-full rounded-full bg-gradient-to-r from-lime-dim to-lime transition-[width] duration-700" style={{ width: credits ? `${(credits.used / credits.limit) * 100}%` : "0%" }} />
      </div>
      <p className="mt-2 text-[11px] text-subtle">{data ? `${data.plan.name} plan · renews ${fmtDate(data.plan.renewsAt, { day: "numeric", month: "short" })}` : "Loading usage…"}</p>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const { user, signOut } = useSession();
  const router = useRouter();
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobile ? "hidden" : "";
  }, [mobile]);

  return (
    <div className="flex min-h-dvh bg-bg">
      {/* Desktop sidebar */}
      <aside className={cn("sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface/60 px-3 py-5 transition-[width] duration-300 ease-out lg:flex", collapsed ? "w-[76px]" : "w-[252px]")}>
        <div className={cn("mb-8 flex items-center px-2", collapsed ? "justify-center" : "justify-between")}>
          <Link href="/dashboard" aria-label="LocalLead home">
            <Logo withText={!collapsed} />
          </Link>
          {!collapsed && (
            <button onClick={() => setCollapsed(true)} aria-label="Collapse sidebar" className="rounded-lg p-1.5 text-subtle hover:bg-white/5 hover:text-fg">
              <ChevronsLeft className="h-4 w-4" />
            </button>
          )}
        </div>
        {collapsed && (
          <button onClick={() => setCollapsed(false)} aria-label="Expand sidebar" className="mx-auto mb-4 rounded-lg p-1.5 text-subtle hover:bg-white/5 hover:text-fg">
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
            <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobile(false)} />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              className="absolute inset-y-0 left-0 flex w-[280px] flex-col border-r border-line bg-surface px-4 py-5"
              aria-label="Mobile navigation"
            >
              <div className="mb-8 flex items-center justify-between px-1">
                <Logo />
                <button onClick={() => setMobile(false)} aria-label="Close menu" className="rounded-lg p-1.5 text-muted hover:bg-white/5">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-2">
                <NavList onNavigate={() => setMobile(false)} />
              </div>
              <UsageCard />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-line bg-bg/75 backdrop-blur-xl">
          {api.mode === "demo" && (
            <div className="flex items-center justify-center gap-2 border-b border-line bg-info/[0.06] px-4 py-1.5 text-center text-xs text-info">
              <FlaskConical className="h-3.5 w-3.5 shrink-0" />
              <span>Demo mode — all businesses, audits and research runs are fictional sample data. No real research is performed.</span>
            </div>
          )}
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button onClick={() => setMobile(true)} aria-label="Open menu" className="-ml-1 rounded-lg p-2 text-muted hover:bg-white/5 lg:hidden">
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
                className="h-10 w-full rounded-xl border border-line bg-white/[0.025] pl-9 pr-14 text-sm placeholder:text-subtle transition-colors focus:border-lime/40 focus:outline-none"
              />
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-line px-1.5 py-0.5 text-[10px] text-subtle sm:block">Ctrl K</kbd>
            </form>
            <div className="ml-auto flex items-center gap-1.5">
              <Link href="/research" aria-label="Research activity" className="relative rounded-xl p-2.5 text-muted transition-colors hover:bg-white/5 hover:text-fg">
                <Bell className="h-[18px] w-[18px]" />
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-lime" />
              </Link>
              <Dropdown
                label="Account menu"
                trigger={
                  <span className="flex items-center gap-2.5 rounded-xl py-1 pl-1 pr-2 transition-colors hover:bg-white/5">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-lime/80 to-info/70 text-[13px] font-semibold text-lime-ink">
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
                  { label: "Log out", icon: <LogOut />, onSelect: () => void signOut(), danger: true },
                ]}
              />
            </div>
          </div>
        </header>
        <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
