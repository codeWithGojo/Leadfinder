import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...v: ClassValue[]) => twMerge(clsx(v));

export const fmtNum = (n: number) => new Intl.NumberFormat("en").format(n);

export function fmtDate(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", opts);
}

export function timeAgo(iso: string | null | undefined) {
  if (!iso) return "never";
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d}d ago` : fmtDate(iso);
}

export function scoreTone(score: number | null | undefined): "good" | "mid" | "bad" | "none" {
  if (score == null) return "none";
  return score >= 70 ? "good" : score >= 45 ? "mid" : "bad";
}

export const toneColor = { good: "var(--color-brand)", mid: "var(--color-warn)", bad: "var(--color-danger)", none: "var(--color-subtle)" } as const;

type Cell = string | number | null;

/**
 * Downloads rows as CSV. "excel" adds a UTF-8 BOM so Excel shows accents and
 * emoji correctly; "sheets" is plain UTF-8 with ISO dates and phone numbers kept
 * as text, which Google Sheets imports cleanly (File → Import).
 */
export function downloadCsv(filename: string, rows: Cell[][], format: "excel" | "sheets" = "excel") {
  const esc = (v: Cell) => {
    let s = v == null ? "" : String(v);
    // Leading +, =, -, @ would be read as a formula (and phone numbers lose their +).
    if (format === "sheets" && /^[+=\-@]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = rows.map((r) => r.map(esc).join(",")).join("\r\n");
  const blob = new Blob([format === "excel" ? "\uFEFF" : "", body], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Tab-separated text: paste straight into Google Sheets or Excel. */
export function toTsv(rows: Cell[][]): string {
  return rows.map((r) => r.map((v) => (v == null ? "" : String(v).replace(/[\t\r\n]/g, " "))).join("\t")).join("\n");
}
