"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useApi } from "@/lib/api";
import { PageHeader, StatCard } from "@/components/dashboard/shell";
import { OrgGate } from "@/components/issuer/org-gate";
import type { IssuerAnalytics } from "@/components/issuer/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/state";
import { payLabel } from "@/lib/utils";

function Body() {
  const { data, error, reload } = useApi<IssuerAnalytics>("/api/v1/issuers/me/analytics");
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-72" />;
  const t = data.totals;
  const series = data.daily.map(d => ({ day: d.day.slice(5), Confirmed: Number(d.confirmed), Other: Number(d.total) - Number(d.confirmed) }));
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Confirmed" value={t.confirmed} hint="Verified on the network" />
        <StatCard label="In flight" value={t.pending} hint="Prepared, submitted or pending" />
        <StatCard label="Failed / expired" value={t.failed} />
        <StatCard label="Redemption requests" value={t.redemption_requests} hint={`${t.redemptions_open} open`} />
      </div>
      <Card className="mt-6"><CardHeader><CardTitle>Subscriptions, last 30 days</CardTitle></CardHeader><CardContent>
        {series.length === 0 ? <EmptyState title="No activity yet">The chart is drawn from real subscription records and stays empty until some exist.</EmptyState> : (
          <div className="h-72" role="img" aria-label="Daily subscriptions, confirmed versus other"><ResponsiveContainer width="100%" height="100%">
            <BarChart data={series}><CartesianGrid stroke="var(--border)" vertical={false} /><XAxis dataKey="day" stroke="var(--text-secondary)" fontSize={12} /><YAxis allowDecimals={false} stroke="var(--text-secondary)" fontSize={12} />
              <Tooltip cursor={{ fill: "rgba(255,255,255,.04)" }} contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8 }} />
              <Bar dataKey="Confirmed" stackId="a" fill="var(--primary)" radius={[0, 0, 0, 0]} /><Bar dataKey="Other" stackId="a" fill="var(--secondary)" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
        )}
      </CardContent></Card>
      <Card className="mt-6"><CardHeader><CardTitle>Distribution volume</CardTitle></CardHeader><CardContent>
        {data.volumeByPaymentAsset.length ? <ul className="space-y-1 text-sm">{data.volumeByPaymentAsset.map(v => <li key={v.payment_asset} className="tabular-nums"><span className="text-xl font-semibold">{v.volume}</span> <span className="text-muted">{payLabel(v.payment_asset)} from confirmed subscriptions</span></li>)}</ul> : <p className="text-sm text-muted">No confirmed subscriptions yet.</p>}
      </CardContent></Card>
    </>
  );
}
export default function Analytics() { return (<><PageHeader title="Analytics" description="Computed from stored records. Nothing here is estimated." /><OrgGate>{() => <Body />}</OrgGate></>); }
