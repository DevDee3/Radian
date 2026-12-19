"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/utils";
import { PageHeader } from "@/components/dashboard/shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/form";
import { Table, TableWrap, Td, Th } from "@/components/ui/table";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/state";
import { AppPicker, KeyReveal, useSelectedApp, type App, type KeyItem } from "@/components/developer/apps";

function Keys({ app }: { app: App }) {
  const [keys, setKeys] = useState<KeyItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reveal, setReveal] = useState<{ title: string; value: string; secret: boolean } | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; action: "rotate" | "revoke" } | null>(null);
  const [busy, setBusy] = useState(false); const [actionError, setActionError] = useState<string | null>(null);
  const [kind, setKind] = useState<"publishable" | "secret">("publishable"); const [label, setLabel] = useState("");

  const load = useCallback(async () => {
    setError(null);
    try { setKeys((await api<KeyItem[]>(`/api/v1/apps/${app.id}/keys`)).data); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load keys"); }
  }, [app.id]);
  useEffect(() => { setKeys(null); setReveal(null); setConfirm(null); void load(); }, [load]);

  async function run(fn: () => Promise<void>) {
    setBusy(true); setActionError(null);
    try { await fn(); await load(); } catch (e) { setActionError(e instanceof Error ? e.message : "Action failed"); } finally { setBusy(false); setConfirm(null); }
  }
  const create = (e: React.FormEvent) => { e.preventDefault(); void run(async () => {
    const r = await api<{ key: string; kind: "publishable" | "secret" }>(`/api/v1/apps/${app.id}/keys`, { method: "POST", body: { kind, label } });
    setReveal({ title: `New ${r.data.kind} key`, value: r.data.key, secret: r.data.kind === "secret" }); setLabel("");
  }); };
  const rotate = (k: KeyItem) => run(async () => {
    const r = await api<{ key: string; kind: "publishable" | "secret" }>(`/api/v1/apps/${app.id}/keys/${k.id}/rotate`, { method: "POST" });
    setReveal({ title: `Rotated ${k.prefix}: the old key is now revoked`, value: r.data.key, secret: r.data.kind === "secret" });
  });
  const revoke = (k: KeyItem) => run(async () => { await api(`/api/v1/apps/${app.id}/keys/${k.id}`, { method: "DELETE" }); });

  return (
    <div className="space-y-6">
      {app.status === "disabled" && <p role="status" className="rounded-lg border border-warning/40 bg-warning/5 px-4 py-3 text-sm text-warning">This application is disabled. Re-enable it under Applications to manage keys.</p>}
      {reveal && <KeyReveal title={reveal.title} keys={[{ label: "API key", value: reveal.value, secret: reveal.secret }]} onDismiss={() => setReveal(null)} />}
      <form onSubmit={create} className="grid items-end gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:grid-cols-[180px_1fr_auto]">
        <Field label="Key type" htmlFor="k-kind"><Select id="k-kind" value={kind} onChange={e => setKind(e.target.value as typeof kind)}><option value="publishable">Publishable (browser)</option><option value="secret">Secret (server)</option></Select></Field>
        <Field label="Label" htmlFor="k-label"><Input id="k-label" maxLength={60} value={label} onChange={e => setLabel(e.target.value)} placeholder="e.g. Production web" /></Field>
        <Button type="submit" disabled={busy || app.status !== "active"}>Create key</Button>
      </form>
      {actionError && <ErrorState message={actionError} />}
      {error ? <ErrorState message={error} onRetry={load} /> : !keys ? <Skeleton className="h-40" /> : keys.length === 0 ? (
        <EmptyState title="No keys">Create a publishable key for browsers or a secret key for your server.</EmptyState>
      ) : (
        <TableWrap><Table>
          <thead><tr><Th>Key</Th><Th>Type</Th><Th>Status</Th><Th>Created</Th><Th>Last used</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
          <tbody>{keys.map(k => (
            <tr key={k.id}>
              <Td><span className="font-mono text-xs">{k.prefix}_…</span>{k.label && <span className="block text-xs text-muted">{k.label}</span>}</Td>
              <Td><Badge tone={k.kind === "secret" ? "warning" : "cyan"}>{k.kind}</Badge></Td>
              <Td><Badge tone={k.status === "active" ? "success" : "neutral"}>{k.status}</Badge></Td>
              <Td className="whitespace-nowrap text-muted">{fmtDate(k.created_at)}</Td>
              <Td className="whitespace-nowrap text-muted">{k.last_used_at ? fmtDate(k.last_used_at) : "Never"}</Td>
              <Td className="text-right">
                {k.status !== "active" ? <span className="text-xs text-muted">Revoked {k.revoked_at ? fmtDate(k.revoked_at) : ""}</span>
                  : confirm?.id === k.id ? (
                    <span className="inline-flex flex-wrap items-center justify-end gap-2">
                      <span className="text-xs text-muted">{confirm.action === "rotate" ? "Revoke this key and issue a new one?" : "Revoke permanently?"}</span>
                      <Button size="sm" variant="danger" disabled={busy} onClick={() => confirm.action === "rotate" ? rotate(k) : revoke(k)}>Confirm</Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
                    </span>
                  ) : (
                    <span className="inline-flex gap-2">
                      <Button size="sm" variant="secondary" onClick={() => setConfirm({ id: k.id, action: "rotate" })}>Rotate</Button>
                      <Button size="sm" variant="danger" onClick={() => setConfirm({ id: k.id, action: "revoke" })}>Revoke</Button>
                    </span>
                  )}
              </Td>
            </tr>
          ))}</tbody>
        </Table></TableWrap>
      )}
      <p className="text-xs text-muted">Radian stores only an HMAC of each key. Rotating revokes the old key immediately; update your deployment with the new one.</p>
    </div>
  );
}

export default function KeysPage() {
  const { apps, app, setId, gate } = useSelectedApp();
  return (
    <>
      <PageHeader title="API keys" description="Publishable keys (rdn_pk_) run in browsers on allowed origins. Secret keys (rdn_sk_) are server-only." actions={<AppPicker apps={apps} value={app?.id ?? null} onChange={setId} />} />
      {gate(a => <Keys app={a} />)}
    </>
  );
}
