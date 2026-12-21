"use client";
import Link from "next/link";
import { ArrowRight, BarChart3, PackagePlus, Send, Undo2 } from "lucide-react";
import { useApi } from "@/lib/api";
import { PageHeader, StatCard } from "@/components/dashboard/shell";
import { OrgGate } from "@/components/issuer/org-gate";
import type { IssuerAnalytics } from "@/components/issuer/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/state";
import { payLabel } from "@/lib/utils";

function Body({ orgName }: { orgName: string }) {
  const { data, loading, error, reload } = useApi<IssuerAnalytics>("/api/v1/issuers/me/analytics");
  const t = data?.totals;
  return (
    <>
      <PageHeader title="Overview" description={`${orgName}: how your registered assets are being distributed.`}
        actions={<Button asChild><Link href="/dashboard/issuer/register">Register asset</Link></Button>} />
      {error && <ErrorState message={error} onRetry={reload} />}
      <Card className="mb-6 overflow-hidden border-primary/25 bg-gradient-to-br from-primary/10 via-surface to-surface">
        <CardHeader><CardTitle>What would you like to do?</CardTitle><p className="text-sm text-muted">Move from setup to distribution with a few focused actions.</p></CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <QuickAction href="/dashboard/issuer/register" icon={PackagePlus} title="Register an asset" description="Add an existing Stellar asset" />
          <QuickAction href="/dashboard/issuer/distribution" icon={Send} title="Open distribution" description="Choose what apps can discover" />
          <QuickAction href="/dashboard/issuer/redemptions" icon={Undo2} title="Review redemptions" description="See investor requests" />
          <QuickAction href="/dashboard/issuer/analytics" icon={BarChart3} title="View analytics" description="Inspect confirmed activity" />
        </CardContent>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Registered assets" value={t?.registered_assets} loading={loading && !t} />
        <StatCard label="Distribution volume" loading={loading && !t} hint="Confirmed subscriptions only"
          value={data?.volumeByPaymentAsset.length ? <span className="text-2xl">{data.volumeByPaymentAsset.map(v => `${v.volume} ${payLabel(v.payment_asset)}`).join(" · ")}</span> : "0"} />
        <StatCard label="Active applications" value={t?.active_applications} loading={loading && !t} hint="Apps with at least one subscription" />
        <StatCard label="Total subscriptions" value={t?.total_subscriptions} loading={loading && !t} hint={t ? `${t.confirmed} confirmed · ${t.pending} in flight · ${t.failed} failed/expired` : undefined} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Redemption requests</CardTitle></CardHeader><CardContent>
          <p className="text-3xl font-semibold tabular-nums">{t?.redemptions_open ?? "–"} <span className="text-sm font-normal text-muted">awaiting review of {t?.redemption_requests ?? "–"}</span></p>
          <p className="mt-2 text-sm text-muted">Approving records your decision. Radian does not move funds.</p>
          <Button asChild variant="secondary" size="sm" className="mt-3"><Link href="/dashboard/issuer/redemptions">Review requests <ArrowRight className="h-4 w-4" /></Link></Button>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Before you open an asset</CardTitle></CardHeader><CardContent>
          <ul className="space-y-2 text-sm text-muted">
            <li>Registering an asset on Radian does not create or legally issue the underlying instrument.</li>
            <li>Eligibility checks are a simulation for the testnet demo, not KYC.</li>
            <li>An asset shows as <Badge tone="success">Anchored</Badge> only after its metadata hash is recorded on the Soroban registry.</li>
          </ul>
        </CardContent></Card>
      </div>
    </>
  );
}

function QuickAction({ href, icon: Icon, title, description }: { href: string; icon: typeof PackagePlus; title: string; description: string }) {
  return <Link href={href} className="group rounded-lg border border-border/80 bg-surface/70 p-3 transition-colors hover:border-primary/60 hover:bg-surface-2">
    <div className="flex items-center justify-between"><Icon className="h-4 w-4 text-primary" /><ArrowRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" /></div>
    <p className="mt-3 text-sm font-medium">{title}</p><p className="mt-0.5 text-xs text-muted">{description}</p>
  </Link>;
}
export default function IssuerOverview() { return <OrgGate>{org => <Body orgName={org.name} />}</OrgGate>; }
