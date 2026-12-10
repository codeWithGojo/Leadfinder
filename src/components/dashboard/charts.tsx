"use client";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DashboardStats } from "@/types";

const tooltipStyle = {
  background: "var(--elev)",
  border: "1px solid var(--line-strong)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--fg)",
  backdropFilter: "blur(12px)",
};

export function TrendChart({ data }: { data: DashboardStats["trend"] }) {
  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ left: -18, right: 8, top: 10, bottom: 0 }}>
          <defs>
            <linearGradient id="gDisc" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gQual" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.32} />
              <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: "var(--subtle)", fontSize: 12 }} />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--subtle)", fontSize: 12 }} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: "var(--line-strong)" }} />
          <Area type="monotone" dataKey="discovered" name="Discovered" stroke="var(--chart-1)" strokeWidth={2} fill="url(#gDisc)" animationDuration={1200} />
          <Area type="monotone" dataKey="qualified" name="Qualified" stroke="var(--chart-2)" strokeWidth={2} fill="url(#gQual)" animationDuration={1400} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DistributionChart({ stats }: { stats: DashboardStats }) {
  const data = [
    { name: "No website", value: stats.noWebsite, color: "var(--chart-2)" },
    { name: "Needs improvement", value: stats.needsImprovement, color: "var(--chart-3)" },
    { name: "Good presence", value: stats.goodPresence, color: "var(--chart-1)" },
    { name: "Needs verification", value: Math.max(0, stats.discovered - stats.noWebsite - stats.needsImprovement - stats.goodPresence), color: "var(--subtle)" },
  ];
  const total = data.reduce((a, b) => a + b.value, 0);
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative h-[180px] w-[180px] shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="value" innerRadius={62} outerRadius={84} paddingAngle={3} stroke="none" animationDuration={1100}>
              {data.map((d) => <Cell key={d.name} fill={d.color} />)}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="tabular text-2xl font-semibold">{total}</p>
            <p className="text-[11px] uppercase tracking-[0.14em] text-subtle">businesses</p>
          </div>
        </div>
      </div>
      <ul className="w-full space-y-3">
        {data.map((d) => (
          <li key={d.name} className="flex items-center gap-3 text-[13px]">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: d.color }} />
            <span className="flex-1 text-muted">{d.name}</span>
            <span className="tabular font-medium">{d.value}</span>
            <span className="tabular w-10 text-right text-subtle">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
