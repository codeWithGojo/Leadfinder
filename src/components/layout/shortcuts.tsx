"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, type RefObject } from "react";
import { Modal } from "@/components/ui/modal";

export const SHORTCUTS: { keys: string[]; label: string; href?: string }[] = [
  { keys: ["/"], label: "Search businesses" },
  { keys: ["Ctrl", "K"], label: "Search businesses" },
  { keys: ["g", "d"], label: "Go to dashboard", href: "/dashboard" },
  { keys: ["g", "r"], label: "Go to AI research", href: "/research" },
  { keys: ["g", "b"], label: "Go to businesses", href: "/leads" },
  { keys: ["g", "s"], label: "Go to saved leads", href: "/crm" },
  { keys: ["g", "p"], label: "Go to pitch generator", href: "/pitches" },
  { keys: ["?"], label: "Show keyboard shortcuts" },
];

const GOTO: Record<string, string> = Object.fromEntries(SHORTCUTS.filter((s) => s.href).map((s) => [s.keys[1], s.href!]));

function typing(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

/** Global shortcuts: "/" and Ctrl/⌘K focus search, "g" then a letter navigates, "?" opens help. */
export function KeyboardShortcuts({ searchRef }: { searchRef: RefObject<HTMLInputElement | null> }) {
  const router = useRouter();
  const [help, setHelp] = useState(false);

  useEffect(() => {
    let pendingG = 0;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "?") {
        e.preventDefault();
        setHelp(true);
      } else if (e.key === "g") {
        pendingG = Date.now();
      } else if (pendingG && Date.now() - pendingG < 1200 && GOTO[e.key]) {
        e.preventDefault();
        pendingG = 0;
        router.push(GOTO[e.key]);
      } else {
        pendingG = 0;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, searchRef]);

  return (
    <Modal open={help} onClose={() => setHelp(false)} title="Keyboard shortcuts" description="Shortcuts work anywhere except while typing in a field.">
      <ul className="divide-y divide-line">
        {SHORTCUTS.map((s) => (
          <li key={s.keys.join("+") + s.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <span className="text-muted">{s.label}</span>
            <span className="flex items-center gap-1">
              {s.keys.map((k, i) => (
                <span key={k + i} className="flex items-center gap-1">
                  {i > 0 && <span className="text-[11px] text-subtle">{s.keys[0] === "g" ? "then" : "+"}</span>}
                  <kbd className="min-w-6 rounded-md border border-line-strong bg-elev px-1.5 py-0.5 text-center font-mono text-[11px] text-fg">{k}</kbd>
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
