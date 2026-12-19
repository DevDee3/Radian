"use client";
import { useState } from "react";
import { useApi } from "@/lib/api";
import { fmtDate } from "@/lib/utils";
import { PageHeader } from "@/components/dashboard/shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableWrap, Td, Th } from "@/components/ui/table";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/state";
import { AppPicker, useSelectedApp, type App } from "@/components/developer/apps";

interface Log { id: string; method: string; path: string; status: number; duration_ms: number; created_at: string }
const LIMIT = 20;

function Logs({ app }: { app: App }) {
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useApi<Log[]>(`/api/v1/apps/${app.id}/logs?page=${page}&limit=${LIMIT}`);
  const pages = Math.max(1, Math.ceil((meta?.total ?? 0) / LIMIT));
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data && loading) return <Skeleton className="h-64" />;
  if (!data || (data.length === 0 && page === 1)) return <EmptyState title="No requests yet">Requests made with this application’s API keys will be logged here (method, path, status, latency; never request bodies or keys).</EmptyState>;
  return (
    <div className="space-y-3">
      <TableWrap><Table>
        <thead><tr><Th>Time</Th><Th>Method</Th><Th>Path</Th><Th>Status</Th><Th className="text-right">Latency</Th></tr></thead>
        <tbody>{data.map(l => (
          <tr key={l.id}><Td className="whitespace-nowrap text-muted">{fmtDate(l.created_at)}</Td><Td className="font-mono text-xs">{l.method}</Td><Td className="break-all font-mono text-xs">{l.path}</Td>
            <Td><Badge tone={l.status < 400 ? "success" : l.status < 500 ? "warning" : "danger"}>{l.status}</Badge></Td><Td className="text-right tabular-nums text-muted">{l.duration_ms} ms</Td></tr>
        ))}</tbody>
      </Table></TableWrap>
      <div className="flex items-center justify-between text-sm text-muted">
        <span>Page {page} of {pages} · {meta?.total ?? 0} requests</span>
        <span className="flex gap-2">
          <Button size="sm" variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <Button size="sm" variant="secondary" disabled={page >= pages || loading} onClick={() => setPage(p => p + 1)}>Next</Button>
          <Button size="sm" variant="ghost" onClick={reload}>Refresh</Button>
        </span>
      </div>
    </div>
  );
}

export default function LogsPage() {
  const { apps, app, setId, gate } = useSelectedApp();
  return (
    <>
      <PageHeader title="API logs" description="Most recent requests first, per application." actions={<AppPicker apps={apps} value={app?.id ?? null} onChange={setId} />} />
      {gate(a => <Logs key={a.id} app={a} />)}
    </>
  );
}
