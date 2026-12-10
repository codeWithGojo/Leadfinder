import type { ResearchJobStatus } from "@/types";
import { Badge, type Tone } from "@/components/ui/badge";

const MAP: Record<ResearchJobStatus, { label: string; tone: Tone }> = {
  idle: { label: "Idle", tone: "neutral" },
  queued: { label: "Queued", tone: "neutral" },
  processing: { label: "Processing", tone: "info" },
  paused: { label: "Paused", tone: "warn" },
  completed: { label: "Completed", tone: "lime" },
  failed: { label: "Stopped", tone: "danger" },
};

export function JobStatusBadge({ status }: { status: ResearchJobStatus }) {
  const s = MAP[status];
  return (
    <Badge tone={s.tone}>
      {status === "processing" ? (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-60" />
          <span className="relative h-1.5 w-1.5 rounded-full bg-current" />
        </span>
      ) : (
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
      )}
      {s.label}
    </Badge>
  );
}
