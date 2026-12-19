"use client";
import { useState } from "react";
import { useApi } from "@/lib/api";
import { PageHeader } from "@/components/dashboard/shell";
import { OrgGate } from "@/components/issuer/org-gate";
import { Badge, statusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/state";
import { Table, TableWrap, Td, Th } from "@/components/ui/table";
import { explorerTx, fmtDate, shortHash } from "@/lib/utils";

interface Sub { id: string; symbol: string; amount: string; units: string; status: string; txHash: string | null; wallet_address: string; createdAt: string; failureReason: string | null; delivery: { status: string } }
const LIMIT = 15;

function Body() {
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useApi<Sub[]>(`/api/v1/subscriptions?page=${page}&limit=${LIMIT}`);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-48" />;
  if (!data.length) return <EmptyState title="No subscriptions yet">Subscriptions made through integrated apps will appear here. A status of confirmed means Radian verified the payment on the Stellar network.</EmptyState>;
  const pages = Math.max(1, Math.ceil((meta?.total ?? 0) / LIMIT));
  return (
    <div className="space-y-4">
      <TableWrap><Table><thead><tr><Th>Created</Th><Th>Asset</Th><Th>Wallet</Th><Th>Amount</Th><Th>Status</Th><Th>Delivery</Th><Th>Transaction</Th></tr></thead><tbody>
        {data.map(s => (
          <tr key={s.id}>
            <Td className="whitespace-nowrap">{fmtDate(s.createdAt)}</Td><Td>{s.symbol}</Td><Td className="font-mono text-xs">{shortHash(s.wallet_address)}</Td><Td className="tabular-nums">{s.amount}</Td>
            <Td><Badge tone={statusTone(s.status)}>{s.status}</Badge>{s.failureReason && <p className="mt-1 max-w-48 text-xs text-danger">{s.failureReason}</p>}</Td>
            <Td><Badge tone={statusTone(s.delivery.status)}>{s.delivery.status}</Badge></Td>
            <Td>{s.txHash ? <a className="font-mono text-xs text-secondary underline" href={explorerTx(s.txHash)} target="_blank" rel="noreferrer">{shortHash(s.txHash)}</a> : "—"}</Td>
          </tr>
        ))}
      </tbody></Table></TableWrap>
      <div className="flex items-center justify-between text-sm text-muted"><span>Page {page} of {pages} · {meta?.total ?? 0} total</span>
        <span className="flex gap-2"><Button size="sm" variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= pages || loading} onClick={() => setPage(p => p + 1)}>Next</Button></span></div>
    </div>
  );
}
export default function Subs() { return (<><PageHeader title="Subscriptions" description="Every subscription to your assets, from every integrated application." /><OrgGate>{() => <Body />}</OrgGate></>); }
