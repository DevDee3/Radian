"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useApi } from "@/lib/api";
import { PageHeader } from "@/components/dashboard/shell";
import { AnchorButton, StatusSelect } from "@/components/issuer/asset-actions";
import type { MyAsset } from "@/components/issuer/types";
import { Badge, statusTone } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/state";
import { Table, TableWrap, Td, Th } from "@/components/ui/table";
import { explorerTx, fmtDate, payLabel, shortHash } from "@/lib/utils";

interface Sub { id: string; amount: string; units: string; status: string; txHash: string | null; wallet_address: string; createdAt: string; failureReason: string | null }
const Row = ({ k, children }: { k: string; children: React.ReactNode }) => <div className="grid gap-0.5 border-b border-border/60 py-2.5 sm:grid-cols-[170px_1fr]"><dt className="text-xs uppercase tracking-wider text-muted">{k}</dt><dd className="min-w-0 break-all text-sm">{children}</dd></div>;

export default function AssetDetail() {
  const { id } = useParams<{ id: string }>();
  const a = useApi<MyAsset & { disclaimer: string }>(`/api/v1/assets/${id}`);
  const t = useApi<Sub[]>(`/api/v1/assets/${id}/transactions?limit=20`);
  if (a.error) return <ErrorState message={a.error} onRetry={a.reload} />;
  const x = a.data;
  return (
    <>
      <Link href="/dashboard/issuer/assets" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"><ArrowLeft className="h-4 w-4" />My assets</Link>
      {!x ? <Skeleton className="h-64" /> : (
        <>
          <PageHeader title={x.name} description={`${x.symbol} · ${x.category}`} actions={<div className="flex flex-wrap gap-1.5">{x.is_demo && <Badge tone="warning">DEMO · Testnet</Badge>}<Badge tone={statusTone(x.distribution_status ?? "draft")}>{x.distribution_status}</Badge><Badge tone={x.anchored_on_chain ? "success" : "neutral"}>{x.anchored_on_chain ? "Anchored on-chain" : "Not anchored"}</Badge></div>} />
          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <Card><CardHeader><CardTitle>Registered details</CardTitle></CardHeader><CardContent>
              <dl>
                <Row k="Asset ID"><span className="font-mono text-xs">{x.id}</span></Row>
                <Row k="Description">{x.description || "—"}</Row>
                {x.kind === "classic" ? <Row k="Stellar asset"><span className="font-mono text-xs">{x.stellar_asset_code}:{x.stellar_asset_issuer}</span></Row> : <Row k="Contract"><span className="font-mono text-xs">{x.contract_address}</span></Row>}
                <Row k="Treasury account"><span className="font-mono text-xs">{x.treasury_account}</span></Row>
                <Row k="Price / minimum">{x.price_per_unit} {payLabel(x.payment_asset)} per unit · min {x.min_subscription}</Row>
                <Row k="Eligibility">{x.eligibility.requireDemoKyc ? "Simulated demo check" : "No check"}{x.eligibility.minAmount ? ` · min ${x.eligibility.minAmount}` : ""}{x.eligibility.allowedRegions.length ? ` · ${x.eligibility.allowedRegions.join(", ")}` : ""}</Row>
                {x.reference_url && <Row k="Reference"><a className="text-secondary underline" href={x.reference_url} target="_blank" rel="noreferrer">{x.reference_url}</a></Row>}
                {x.onchain_tx_hash && <Row k="Registry tx"><a className="text-secondary underline" href={explorerTx(x.onchain_tx_hash)} target="_blank" rel="noreferrer">{shortHash(x.onchain_tx_hash, 12, 8)}</a></Row>}
              </dl>
              <p className="mt-4 rounded-lg border border-border bg-background p-3 text-xs text-muted">{x.disclaimer}</p>
            </CardContent></Card>
            <Card className="h-fit"><CardHeader><CardTitle>Distribution</CardTitle></CardHeader><CardContent className="space-y-4">
              <div><p className="mb-1.5 text-xs uppercase tracking-wider text-muted">Availability</p><StatusSelect asset={x} onChanged={a.reload} /><p className="mt-2 text-xs text-muted">Only <strong>active</strong> assets appear to apps.</p></div>
              <div><p className="mb-1.5 text-xs uppercase tracking-wider text-muted">On-chain registry</p><AnchorButton asset={x} onChanged={a.reload} /></div>
            </CardContent></Card>
          </div>
          <h2 className="mb-3 mt-8 text-lg font-semibold">Transaction activity</h2>
          {t.error ? <ErrorState message={t.error} onRetry={t.reload} /> : !t.data ? <Skeleton className="h-32" /> : !t.data.length ? <EmptyState title="No subscriptions yet">Subscriptions made through any integrated app will appear here.</EmptyState> : (
            <TableWrap><Table><thead><tr><Th>Created</Th><Th>Wallet</Th><Th>Amount</Th><Th>Status</Th><Th>Tx</Th></tr></thead><tbody>
              {t.data.map(s => <tr key={s.id}><Td>{fmtDate(s.createdAt)}</Td><Td className="font-mono text-xs">{shortHash(s.wallet_address)}</Td><Td className="tabular-nums">{s.amount}</Td><Td><Badge tone={statusTone(s.status)}>{s.status}</Badge></Td><Td>{s.txHash ? <a className="font-mono text-xs text-secondary underline" href={explorerTx(s.txHash)} target="_blank" rel="noreferrer">{shortHash(s.txHash)}</a> : "—"}</Td></tr>)}
            </tbody></Table></TableWrap>
          )}
        </>
      )}
    </>
  );
}
