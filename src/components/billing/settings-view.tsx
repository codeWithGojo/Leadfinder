"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, CircleDashed, CreditCard, LogOut, PlugZap, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useQuery } from "@/hooks/use-query";
import { PageHeader } from "@/components/layout/page-header";
import { useSession } from "@/components/layout/session";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Switch } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { SkeletonRows } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { Reveal } from "@/components/motion/reveal";
import { ScoreRing } from "@/components/motion/score-ring";
import { TiltCard } from "@/components/motion/tilt-card";
import { fmtDate, fmtNum } from "@/lib/utils";

export function SettingsView() {
  const account = useQuery("account", () => api.getAccount());
  const { user, signOut } = useSession();
  const toast = useToast();
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [prefs, setPrefs] = useState({ digest: true, jobDone: true, followUps: true });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!account.data) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- seed form once data arrives
    setName(account.data.name);
    setCompany(account.data.company ?? "");
  }, [account.data]);

  if (account.error) return <Card><ErrorState error={account.error} onRetry={account.refetch} /></Card>;
  const a = account.data;

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader title="Settings" description="Profile, plan, usage and integrations." />
      {!a ? <Card className="p-6"><SkeletonRows rows={6} /></Card> : (
        <Reveal className="space-y-5">
          <Card data-reveal id="account" className="scroll-mt-32">
            <CardHeader title="Profile" description={user?.demo ? "Demo session — changes are not persisted to a server." : undefined} />
            <form
              className="grid gap-4 p-5 sm:grid-cols-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!name.trim()) return toast("error", "Name is required");
                setSaving(true);
                await new Promise((r) => setTimeout(r, 500));
                setSaving(false);
                toast("success", "Profile saved", user?.demo ? "Saved for this session only (demo mode)." : undefined);
              }}
            >
              <div><Label htmlFor="s-name">Full name</Label><Input id="s-name" value={name} onChange={(e) => setName(e.target.value)} required /></div>
              <div><Label htmlFor="s-company">Company</Label><Input id="s-company" value={company} onChange={(e) => setCompany(e.target.value)} /></div>
              <div className="sm:col-span-2"><Label htmlFor="s-email" hint="Managed by your sign-in provider">Email</Label><Input id="s-email" value={user?.email ?? a.email} disabled /></div>
              <div className="flex justify-end sm:col-span-2"><Button type="submit" variant="primary" loading={saving}>Save changes</Button></div>
            </form>
          </Card>

          <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
            <TiltCard max={5} className="rounded-[20px]">
              <div data-reveal className="gradient-border h-full rounded-[20px]">
                <Card className="relative h-full overflow-hidden border-transparent p-6">
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">Current plan</p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight">{a.plan.name}</p>
                  <p className="mt-1 text-sm text-muted"><span className="tabular text-fg">${a.plan.price}</span> / month · renews {fmtDate(a.plan.renewsAt)}</p>
                  <ul className="mt-5 space-y-2 text-[13px] text-muted">
                    {["2,000 discoveries / month", "300 website audits", "100 AI research credits", "CSV export & CRM"].map((f) => <li key={f} className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-brand" />{f}</li>)}
                  </ul>
                  <div className="mt-6 flex gap-2">
                    <Button variant="primary" onClick={() => toast("info", "Billing portal not connected", "Plan changes will open the payment provider's portal once billing is integrated.")}>Upgrade</Button>
                    <Button variant="outline" onClick={() => toast("info", "Billing portal not connected")}><CreditCard className="h-4 w-4" /> Manage</Button>
                  </div>
                </Card>
              </div>
            </TiltCard>

            <Card data-reveal id="usage" className="scroll-mt-32">
              <CardHeader title="Usage this cycle" description="Resets on your renewal date" />
              <div className="grid gap-4 p-5 sm:grid-cols-3">
                {a.usage.map((u) => {
                  const pct = Math.round((u.used / u.limit) * 100);
                  return (
                    <div key={u.key} className="flex flex-col items-center rounded-2xl border border-line p-4 text-center">
                      <ScoreRing score={100 - pct} size={96} stroke={8} label="% left" />
                      <p className="mt-3 text-[13px] font-medium">{u.label}</p>
                      <p className="tabular text-xs text-subtle">{fmtNum(u.used)} / {fmtNum(u.limit)}</p>
                      <Progress className="mt-2" value={u.used} max={u.limit} color={pct > 85 ? "var(--color-danger)" : pct > 65 ? "var(--color-warn)" : undefined} label={u.label} />
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <Card data-reveal>
            <CardHeader title="Integrations" description="Connection status of backend services" />
            <ul className="divide-y divide-line">
              {a.integrations.map((i) => (
                <li key={i.name} className="flex items-center gap-4 px-5 py-4">
                  <span className="grid h-9 w-9 place-items-center rounded-xl border border-line text-muted"><PlugZap className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium">{i.name}</p><p className="truncate text-xs text-subtle">{i.detail}</p></div>
                  {i.status === "connected" ? <Badge tone="lime"><CheckCircle2 className="h-3 w-3" />Connected</Badge> : i.status === "error" ? <Badge tone="danger"><XCircle className="h-3 w-3" />Error</Badge> : <Badge><CircleDashed className="h-3 w-3" />Not configured</Badge>}
                </li>
              ))}
            </ul>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card data-reveal>
              <CardHeader title="Notifications" />
              <ul className="space-y-4 p-5">
                {([
                  ["digest", "Weekly prospect digest"],
                  ["jobDone", "Research job finished"],
                  ["followUps", "Follow-up reminders"],
                ] as const).map(([k, l]) => (
                  <li key={k} className="flex items-center justify-between text-sm"><span>{l}</span><Switch checked={prefs[k]} onChange={(v) => setPrefs((p) => ({ ...p, [k]: v }))} label={l} /></li>
                ))}
              </ul>
            </Card>
            <Card data-reveal>
              <CardHeader title="Billing history" />
              <div className="overflow-x-auto p-3">
                <table className="w-full text-sm">
                  <tbody>
                    {a.invoices.map((inv) => (
                      <tr key={inv.id} className="border-b border-line/60 last:border-0">
                        <td className="px-3 py-3 font-mono text-[13px] text-muted">{inv.id}</td>
                        <td className="px-3 py-3 text-muted">{fmtDate(inv.date)}</td>
                        <td className="tabular px-3 py-3">${inv.amount.toFixed(2)}</td>
                        <td className="px-3 py-3 text-right"><Badge tone={inv.status === "paid" ? "lime" : inv.status === "open" ? "warn" : "danger"}>{inv.status}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          <Card data-reveal className="flex items-center justify-between p-5">
            <div><p className="text-sm font-medium">Sign out</p><p className="text-xs text-subtle">End this session on this device.</p></div>
            <Button variant="danger" onClick={() => void signOut()}><LogOut className="h-4 w-4" /> Log out</Button>
          </Card>
        </Reveal>
      )}
    </div>
  );
}
