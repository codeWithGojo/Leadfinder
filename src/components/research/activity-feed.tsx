"use client";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, CheckCircle2, FileSearch, Info, MapPin, XCircle } from "lucide-react";
import type { ResearchEvent } from "@/types";
import { cn } from "@/lib/utils";

const ICON = {
  info: [Info, "text-subtle"],
  found: [MapPin, "text-info"],
  verified: [CheckCircle2, "text-brand"],
  audit: [FileSearch, "text-violet"],
  warning: [AlertTriangle, "text-warn"],
  error: [XCircle, "text-danger"],
} as const;

export function ActivityFeed({ events, max = 40 }: { events: ResearchEvent[]; max?: number }) {
  return (
    <ul className="relative space-y-1" aria-live="polite" aria-label="Research activity">
      <AnimatePresence initial={false}>
        {events.slice(0, max).map((e) => {
          const [Icon, c] = ICON[e.kind];
          return (
            <motion.li
              key={e.id}
              layout
              initial={{ opacity: 0, y: -8, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-start gap-3 rounded-lg px-2 py-1.5 text-[13px]"
            >
              <Icon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", c)} />
              <span className="min-w-0 flex-1 text-muted">{e.message}</span>
              <time className="tabular shrink-0 text-[11px] text-subtle">{new Date(e.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}
