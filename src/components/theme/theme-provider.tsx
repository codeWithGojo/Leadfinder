"use client";
import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from "react";
import { DEFAULT_THEME, THEMES, THEME_STORAGE_KEY, type ThemeId } from "@/config/theme";

const listeners = new Set<() => void>();
const isTheme = (v: unknown): v is ThemeId => THEMES.some((t) => t.id === v);

function read(): ThemeId {
  const attr = document.documentElement.getAttribute("data-theme");
  return isTheme(attr) ? attr : DEFAULT_THEME;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const Ctx = createContext<{ theme: ThemeId; setTheme: (t: ThemeId) => void }>({ theme: DEFAULT_THEME, setTheme: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  // The inline head script already set data-theme; this just mirrors it into React.
  const theme = useSyncExternalStore(subscribe, read, () => DEFAULT_THEME);

  const setTheme = useCallback((t: ThemeId) => {
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.setAttribute("data-theme", t);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, t);
    } catch {
      /* storage blocked (private mode) — theme still applies for this visit */
    }
    const color = THEMES.find((x) => x.id === t)?.meta ?? "#08090a";
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", color));
    listeners.forEach((l) => l());
    window.setTimeout(() => root.classList.remove("theme-switching"), 260);
  }, []);

  return <Ctx.Provider value={{ theme, setTheme }}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
