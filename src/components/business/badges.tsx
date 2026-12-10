import { CircleDashed, CircleSlash, Globe, ShieldCheck, Wrench } from "lucide-react";
import type { Confidence, LeadPriority, LeadStatus, WebsiteStatus } from "@/types";
import { Badge, type Tone } from "@/components/ui/badge";

export const WEBSITE_STATUS: Record<WebsiteStatus, { label: string; tone: Tone; icon: typeof Globe }> = {
  no_website: { label: "No website found", tone: "lime", icon: CircleSlash },
  needs_improvement: { label: "Needs improvement", tone: "warn", icon: Wrench },
  good: { label: "Good website", tone: "info", icon: ShieldCheck },
  needs_verification: { label: "Needs verification", tone: "neutral", icon: CircleDashed },
};

export function WebsiteStatusBadge({ status }: { status: WebsiteStatus }) {
  const s = WEBSITE_STATUS[status];
  const Icon = s.icon;
  return (
    <Badge tone={s.tone}>
      <Icon className="h-3 w-3" />
      {s.label}
    </Badge>
  );
}

const CONF: Record<Confidence, Tone> = { high: "lime", medium: "warn", low: "danger" };
export function ConfidenceBadge({ value }: { value: Confidence }) {
  return (
    <Badge tone={CONF[value]} dot>
      {value[0].toUpperCase() + value.slice(1)}
    </Badge>
  );
}

/** Pipeline order: New → Contacted → Replied → Meeting → Won / Lost. */
export const LEAD_STATUS: Record<LeadStatus, { label: string; tone: Tone }> = {
  new: { label: "New", tone: "info" },
  contacted: { label: "Contacted", tone: "violet" },
  replied: { label: "Replied", tone: "warn" },
  meeting: { label: "Meeting", tone: "info" },
  won: { label: "Won", tone: "lime" },
  lost: { label: "Lost", tone: "neutral" },
};
export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  return <Badge tone={LEAD_STATUS[status].tone} dot>{LEAD_STATUS[status].label}</Badge>;
}

const PRI: Record<LeadPriority, Tone> = { high: "danger", medium: "warn", low: "neutral" };
export function PriorityBadge({ value }: { value: LeadPriority }) {
  return <Badge tone={PRI[value]}>{value[0].toUpperCase() + value.slice(1)}</Badge>;
}
