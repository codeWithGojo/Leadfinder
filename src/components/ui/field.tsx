"use client";
import { forwardRef, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const base =
  "w-full rounded-xl border border-line bg-fg/[0.025] text-sm text-fg placeholder:text-subtle transition-colors hover:border-line-strong focus:border-brand/50 focus:bg-fg/[0.04] focus:outline-none disabled:opacity-50";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { icon?: ReactNode }>(function Input(
  { className, icon, ...rest },
  ref,
) {
  return (
    <div className="relative">
      {icon && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle [&_svg]:h-4 [&_svg]:w-4">{icon}</span>}
      <input ref={ref} className={cn(base, "h-10 px-3 max-sm:h-11 max-sm:text-base", icon && "pl-9", className)} {...rest} />
    </div>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn(base, "min-h-24 resize-y px-3 py-2.5 leading-relaxed max-sm:text-base", className)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <div className="relative">
      <select ref={ref} className={cn(base, "h-10 appearance-none pl-3 pr-9 max-sm:h-11 max-sm:text-base [&>option]:bg-elev", className)} {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
    </div>
  );
});

export function Label({ children, htmlFor, hint }: { children: ReactNode; htmlFor?: string; hint?: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between text-[13px] font-medium text-muted">
      <span>{children}</span>
      {hint && <span className="text-xs font-normal text-subtle">{hint}</span>}
    </label>
  );
}

export function Checkbox({ checked, onChange, label, indeterminate }: { checked: boolean; onChange: (v: boolean) => void; label: string; indeterminate?: boolean }) {
  return (
    // 16px box, 44px hit area (WCAG 2.5.8) via the padded label wrapper.
    <label className="-m-3.5 inline-grid cursor-pointer place-items-center p-3.5">
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      ref={(el) => {
        if (el) el.indeterminate = Boolean(indeterminate);
      }}
      onChange={(e) => onChange(e.target.checked)}
      className="h-4 w-4 cursor-pointer appearance-none rounded-[5px] border border-line-strong bg-fg/[0.03] transition-colors checked:border-accent checked:bg-accent checked:bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22><path d=%22M4 8.5l2.5 2.5L12 5.5%22 stroke=%22%230c1006%22 stroke-width=%222%22 fill=%22none%22 stroke-linecap=%22round%22/></svg>')] indeterminate:border-accent indeterminate:bg-accent/60"
    />
    </label>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-6 w-10 shrink-0 rounded-full border transition-colors after:absolute after:-inset-x-1 after:-inset-y-[11px] after:content-['']", checked ? "border-brand/60 bg-brand/80" : "border-line-strong bg-fg/[0.06]")}
    >
      <span className={cn("absolute top-0.5 h-[18px] w-[18px] rounded-full bg-knob shadow transition-transform duration-200 ease-[cubic-bezier(.3,1.5,.6,1)]", checked ? "translate-x-[18px]" : "translate-x-0.5")} />
    </button>
  );
}
