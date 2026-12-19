"use client";
import Link from "next/link";
import { useApi } from "@/lib/api";
import { PageHeader } from "@/components/dashboard/shell";
import { OrgGate } from "@/components/issuer/org-gate";
import { AnchorButton, StatusSelect } from "@/components/issuer/asset-actions";
import type { MyAsset } from "@/components/issuer/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/state";
import { explorerTx, payLabel, shortHash } from "@/lib/utils";

function List() {
  const { data, error, reload } = useApi<MyAsset[]>("/api/v1/assets?scope=mine&limit=100");
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-48" />;
  if (!data.length) return <EmptyState title="No assets registered" action={<Button asChild><Link href="/dashboard/issuer/register">Register your first asset</Link></Button>}>Register the metadata for an asset that already exists on Stellar so apps can discover it.</EmptyState>;
  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {data.map(a => (
        <li key={a.id} className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0"><Link href={`/dashboard/issuer/assets/${a.id}`} className="font-semibold hover:text-primary">{a.name}</Link><p className="text-xs text-muted">{a.symbol} · {a.category} · {a.kind}</p></div>
            <div className="flex flex-wrap justify-end gap-1.5">{a.is_demo && <Badge tone="warning">DEMO</Badge>}<Badge tone={a.anchored_on_chain ? "success" : "neutral"}>{a.anchored_on_chain ? "Anchored" : "Not anchored"}</Badge></div>
          </div>
          <p className="break-all font-mono text-xs text-muted">{a.kind === "classic" ? `${a.stellar_asset_code}:${a.stellar_asset_issuer}` : a.contract_address}</p>
          <p className="text-xs text-muted">{a.price_per_unit} {payLabel(a.payment_asset)} / unit · min {a.min_subscription}{a.onchain_tx_hash && <> · registry tx <a className="text-secondary underline" target="_blank" rel="noreferrer" href={explorerTx(a.onchain_tx_hash)}>{shortHash(a.onchain_tx_hash)}</a></>}</p>
          <div className="mt-auto flex flex-wrap items-start gap-3"><StatusSelect asset={a} onChanged={reload} /><AnchorButton asset={a} onChanged={reload} /></div>
        </li>
      ))}
    </ul>
  );
}
export default function MyAssets() {
  return (<><PageHeader title="My Assets" description="Assets registered under your organization. Open one for distribution when it is ready to be shown in apps." actions={<Button asChild><Link href="/dashboard/issuer/register">Register asset</Link></Button>} />
    <OrgGate>{() => <List />}</OrgGate></>);
}
