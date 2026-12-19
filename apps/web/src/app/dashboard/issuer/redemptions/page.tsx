"use client";
import { useState } from "react";
import { api, useApi } from "@/lib/api";
import { PageHeader } from "@/components/dashboard/shell";
import { OrgGate } from "@/components/issuer/org-gate";
import { Badge, statusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/state";
import { Table, TableWrap, Td, Th } from "@/components/ui/table";
import { fmtDate, shortHash } from "@/lib/utils";

interface Red { id: string; symbol: string; units: string; status: string; note: string | null; wallet: string; createdAt: string }

function Body() {
  const { data, error, reload } = useApi<Red[]>("/api/v1/redemptions?limit=50");
  const [busy, setBusy] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  async function decide(id: string, decision: "approved" | "rejected") {
    setBusy(id); setErr(null);
    try { await api(`/api/v1/redemptions/${id}`, { method: "PATCH", body: { decision } }); reload(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); } finally { setBusy(null); }
  }
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-48" />;
  return (
    <>
      <p className="mb-4 rounded-lg border border-border bg-surface p-3 text-sm text-muted">Approving or rejecting records your decision only. Radian does not move funds or settle redemptions; you settle with the investor off-platform.</p>
      {err && <div className="mb-3"><ErrorState message={err} /></div>}
      {!data.length ? <EmptyState title="No redemption requests">Requests from integrated apps will be listed here.</EmptyState> : (
        <TableWrap><Table><thead><tr><Th>Requested</Th><Th>Asset</Th><Th>Wallet</Th><Th>Units</Th><Th>Status</Th><Th>Decision</Th></tr></thead><tbody>
          {data.map(r => (
            <tr key={r.id}>
              <Td className="whitespace-nowrap">{fmtDate(r.createdAt)}</Td><Td>{r.symbol}</Td><Td className="font-mono text-xs">{shortHash(r.wallet)}</Td><Td className="tabular-nums">{r.units}</Td>
              <Td><Badge tone={statusTone(r.status)}>{r.status}</Badge></Td>
              <Td>{r.status === "requested" ? <div className="flex gap-2"><Button size="sm" disabled={busy === r.id} onClick={() => decide(r.id, "approved")}>Approve</Button><Button size="sm" variant="danger" disabled={busy === r.id} onClick={() => decide(r.id, "rejected")}>Reject</Button></div> : <span className="text-xs text-muted">Decided</span>}</Td>
            </tr>
          ))}
        </tbody></Table></TableWrap>
      )}
    </>
  );
}
export default function Redemptions() { return (<><PageHeader title="Redemptions" description="Redemption requests from investors, recorded as intent." /><OrgGate>{() => <Body />}</OrgGate></>); }
