import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { FOOTER_LINKS, SITE } from "@/config/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">Find local businesses that need a better web presence, with the evidence to back it up.</p>
        </div>
        {Object.entries(FOOTER_LINKS).map(([group, links]) => (
          <nav key={group} aria-label={group}>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">{group}</p>
            <ul className="mt-4 space-y-1">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="inline-flex min-h-11 items-center text-sm text-muted md:min-h-9 transition-colors duration-150 hover:text-fg">{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <nav aria-label="Social">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">Follow</p>
          <ul className="mt-4 space-y-1">
            {SITE.social.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm text-muted md:min-h-9 transition-colors duration-150 hover:text-fg">{s.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-subtle sm:flex-row sm:justify-between sm:px-6">
          <p>© 2026 {SITE.name}. All rights reserved.</p>
          <p>Nothing is sent to a business without your approval.</p>
        </div>
      </div>
    </footer>
  );
}
