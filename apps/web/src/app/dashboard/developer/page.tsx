"use client";
import Link from "next/link";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { ArrowRight, Code2, KeyRound, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { PageHeader, StatCard } from "@/components/dashboard/shell";
import { Button } from "@/components/ui/button";
import { Badge, statusTone } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableWrap, Td, Th } from "@/components/ui/table";
import { ErrorState, Skeleton } from "@/components/ui/state";
import { fmtDate } from "@/lib/utils";
import { NoApps, type App } from "@/components/developer/apps";

interface Analytics { totals: Record<string, string>; daily: { day: string; requests: string }[] }
interface Log { id: string; method: string; path: string; status: number; duration_ms: number; created_at: string; app: string }

export default function Overview() {
  const [state, setState] = useState<{ apps: App[]; totals: Record<string, number>; daily: [string, number][]; logs: Log[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const apps = (await api<App[]>("/api/v1/apps?limit=100")).data;
      const per = await Promise.all(apps.map(async a => ({
        a,
        an: (await api<Analytics>(`/api/v1/apps/${a.id}/analytics`)).data,
        logs: (await api<Omit<Log, "app">[]>(`/api/v1/apps/${a.id}/logs?limit=6`)).data,
      })));
      const totals: Record<string, number> = {};
      const days = new Map<string, number>();
      for (const { an } of per) {
        for (const [k, v] of Object.entries(an.totals)) totals[k] = k === "available_assets" ? Number(v) : (totals[k] ?? 0) + Number(v);
        for (const d of an.daily) days.set(d.day, (days.get(d.day) ?? 0) + Number(d.requests));
      }
      const logs = per.flatMap(p => p.logs.map(l => ({ ...l, app: p.a.name }))).sort((x, y) => +new Date(y.created_at) - +new Date(x.created_at)).slice(0, 8);
      setState({ apps, totals, daily: [...days.entries()].sort(([a], [b]) => a.localeCompare(b)), logs });
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load overview"); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const t = state?.totals ?? {};
  const max = Math.max(1, ...(state?.daily.map(d => d[1]) ?? [1]));
  return (
    <>
      <PageHeader title="Developer overview" description="Live numbers for your applications, straight from the Radian API. Nothing here is estimated."
        actions={<Button asChild variant="secondary"><Link href="/dashboard/developer/applications">Manage applications</Link></Button>} />
      {error && <ErrorState message={error} onRetry={load} />}
      {!error && state && state.apps.length === 0 && <NoApps />}
      {!error && (!state || state.apps.length > 0) && (
        <div className="space-y-6">
          <Card className="overflow-hidden border-primary/25 bg-gradient-to-br from-primary/10 via-surface to-surface">
            <CardHeader><CardTitle>Build your integration</CardTitle><p className="text-sm text-muted">Set up an application, create a key, then use the SDK guide to connect it.</p></CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-3">
              <QuickAction href="/dashboard/developer/applications" icon={Plus} title="Create an application" description="Register a fintech app" />
              <QuickAction href="/dashboard/developer/keys" icon={KeyRound} title="Create an API key" description="Allow your app to call Radian" />
              <QuickAction href="/dashboard/developer/sdk" icon={Code2} title="Open SDK integration" description="Copy the embed steps" />
            </CardContent>
          </Card>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Applications" value={state?.apps.length ?? 0} loading={!state} />
            <StatCard label="API requests" value={t.api_requests ?? 0} hint={`${t.api_requests_24h ?? 0} in the last 24h`} loading={!state} />
            <StatCard label="Available assets" value={t.available_assets ?? 0} hint="Active for distribution" loading={!state} />
            <StatCard label="Subscriptions" value={t.subscriptions ?? 0} hint={`${t.confirmed ?? 0} confirmed · ${t.pending ?? 0} in flight · ${t.failed ?? 0} failed/expired`} loading={!state} />
          </div>
          <Card>
            <CardHeader><CardTitle>API requests, last 14 days</CardTitle></CardHeader>
            <CardContent>
              {!state ? <Skeleton className="h-32" /> : state.daily.length === 0 ? <p className="py-6 text-sm text-muted">No requests yet. Make a call with one of your API keys and it will appear here.</p> : (
                <ul className="flex h-36 items-end gap-1.5" aria-label="Requests per day">
                  {state.daily.map(([day, n]) => (
                    <li key={day} className="group flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${day}: ${n} requests`}>
                      <span className="text-[10px] tabular-nums text-muted">{n}</span>
                      <span className="w-full rounded-t bg-primary/70 group-hover:bg-primary" style={{ height: `${Math.max(4, (n / max) * 100)}%` }} />
                      <span className="text-[10px] text-muted">{day.slice(5)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <section aria-labelledby="events">
            <h2 id="events" className="mb-3 text-base font-semibold">Recent integration events</h2>
            {!state ? <Skeleton className="h-40" /> : state.logs.length === 0 ? <p className="text-sm text-muted">No events yet.</p> : (
              <TableWrap><Table>
                <thead><tr><Th>Time</Th><Th>App</Th><Th>Request</Th><Th>Status</Th></tr></thead>
                <tbody>{state.logs.map(l => (
                  <tr key={`${l.app}-${l.id}`}><Td className="whitespace-nowrap text-muted">{fmtDate(l.created_at)}</Td><Td>{l.app}</Td>
                    <Td className="font-mono text-xs"><span className="text-muted">{l.method}</span> {l.path}</Td>
                    <Td><Badge tone={l.status < 400 ? "success" : l.status < 500 ? "warning" : "danger"}>{l.status}</Badge></Td></tr>
                ))}</tbody>
              </Table></TableWrap>
            )}
          </section>
          {state && state.apps.some(a => a.status === "disabled") && <p className="text-xs text-muted">Includes disabled apps: <Badge tone={statusTone("paused")}>disabled</Badge> apps cannot call the API.</p>}
        </div>
      )}
    </>
  );
}

function QuickAction({ href, icon: Icon, title, description }: { href: string; icon: ComponentType<{ className?: string }>; title: string; description: string }) {
  return <Link href={href} className="group rounded-lg border border-border/80 bg-surface/70 p-3 transition-colors hover:border-primary/60 hover:bg-surface-2">
    <div className="flex items-center justify-between"><Icon className="h-4 w-4 text-primary" /><ArrowRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" /></div>
    <p className="mt-3 text-sm font-medium">{title}</p><p className="mt-0.5 text-xs text-muted">{description}</p>
  </Link>;
}
