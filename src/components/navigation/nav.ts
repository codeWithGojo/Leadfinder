import { Bot, Building2, Gauge, KanbanSquare, MessageSquareText, Settings, ShieldCheck } from "lucide-react";

export const NAV = [
  {
    group: "Workspace",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: Gauge },
      { href: "/research", label: "AI Research", icon: Bot },
      { href: "/leads", label: "Businesses", icon: Building2 },
    ],
  },
  {
    group: "Pipeline",
    items: [
      { href: "/crm", label: "Saved leads", icon: KanbanSquare },
      { href: "/pitches", label: "Pitch generator", icon: MessageSquareText },
    ],
  },
  {
    group: "System",
    items: [
      { href: "/admin", label: "Admin", icon: ShieldCheck },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];
