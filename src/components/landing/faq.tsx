import { ChevronDown } from "lucide-react";
import { FAQ } from "@/config/landing";

/** Native <details> accordion: keyboard and screen-reader friendly with no JS. */
export function Faq() {
  return (
    <div className="divide-y divide-line rounded-[18px] border border-line">
      {FAQ.map((f) => (
        <details key={f.q} data-reveal className="group px-5 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[15px] font-medium">
            {f.q}
            <ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
          </summary>
          <p className="pb-5 text-sm leading-relaxed text-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
