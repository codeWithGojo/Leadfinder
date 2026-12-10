import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

/** High-visibility label for fictional/demo content. Solid fill so it reads in every theme. */
export function SampleTag({ className, label = "Sample data" }: { className?: string; label?: string }) {
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-info/40 bg-info/15 px-2.5 text-[11px] font-semibold uppercase tracking-wide text-info", className)}>
      <FlaskConical className="h-3 w-3" aria-hidden />
      {label}
    </span>
  );
}
