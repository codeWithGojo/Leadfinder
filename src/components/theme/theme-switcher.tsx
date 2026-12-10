"use client";
import { Moon, Sun, Zap } from "lucide-react";
import { THEMES, type ThemeId } from "@/config/theme";
import { cn } from "@/lib/utils";
import { useTheme } from "./theme-provider";

const ICON: Record<ThemeId, typeof Sun> = { dark: Moon, light: Sun, lime: Zap };

/** Three-way segmented control: Dark / Light / Lime. Radio semantics for screen readers. */
export function ThemeSwitcher({ className, compact }: { className?: string; compact?: boolean }) {
  const { theme, setTheme } = useTheme();
  return (
    <div role="radiogroup" aria-label="Color theme" className={cn("inline-flex items-center gap-0.5 rounded-full border border-line bg-fg/[0.03] p-0.5", className)}>
      {THEMES.map((t) => {
        const Icon = ICON[t.id];
        const active = theme === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${t.label} theme`}
            title={`${t.label} theme`}
            onClick={() => setTheme(t.id)}
            className={cn(
              "inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors duration-150 max-sm:h-11 max-sm:min-w-11",
              active ? "bg-elev-2 text-fg shadow-card" : "text-muted hover:text-fg",
            )}
          >
            <Icon className={cn("h-3.5 w-3.5", active && t.id === "lime" && "text-brand")} aria-hidden />
            {!compact && <span className="hidden lg:inline">{t.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
