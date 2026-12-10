"use client";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "@/components/layout/logo";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { NAV_LINKS } from "@/config/site";
import { cn } from "@/lib/utils";

/** Public site header: links collapse into a menu below md. */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="LocalLead AI home" className="inline-flex min-h-11 items-center rounded-xl">
          <Logo />
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2 text-sm text-muted transition-colors duration-150 hover:text-fg">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeSwitcher compact className="hidden sm:inline-flex" />
          <Link href="/login" className="hidden rounded-xl px-3 py-2 text-sm text-muted transition-colors duration-150 hover:text-fg md:inline-flex">
            Sign in
          </Link>
          <Link href="/dashboard" prefetch={false} className="inline-flex h-10 items-center rounded-xl bg-accent px-4 text-sm font-medium text-accent-fg transition-[transform,background-color] duration-150 [box-shadow:var(--shadow-accent)] hover:bg-accent-hover active:scale-95 max-sm:h-11">
            Open app
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-fg/5 hover:text-fg md:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      <div id="site-menu" hidden={!open} className={cn("border-t border-line bg-bg px-4 pb-5 pt-2 md:hidden")}>
        <nav aria-label="Mobile" className="flex flex-col">
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="flex min-h-12 items-center border-b border-line text-[15px] text-fg">
              {l.label}
            </Link>
          ))}
          <Link href="/login" onClick={() => setOpen(false)} className="flex min-h-12 items-center border-b border-line text-[15px] text-fg">Sign in</Link>
          <Link href="/demo" prefetch={false} onClick={() => setOpen(false)} className="flex min-h-12 items-center text-[15px] text-brand">View demo dashboard</Link>
        </nav>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm text-muted">Theme</span>
          <ThemeSwitcher />
        </div>
      </div>
    </header>
  );
}
