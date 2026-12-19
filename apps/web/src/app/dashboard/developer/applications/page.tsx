"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/utils";
import { PageHeader } from "@/components/dashboard/shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/form";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/state";
import { KeyReveal, useApps, type App } from "@/components/developer/apps";
import { CodeBlock } from "@/components/dashboard/code-block";

const parseOrigins = (s: string) => s.split(/[\n,]/).map(x => x.trim()).filter(Boolean);

function CreateForm({ onCreated }: { onCreated: (r: { app: App; publishableKey: string; secretKey: string }) => void }) {
  const [name, setName] = useState(""); const [description, setDescription] = useState(""); const [origins, setOrigins] = useState("http://localhost:3100");
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    try {
      const r = await api<{ app: App; publishableKey: string; secretKey: string }>("/api/v1/apps", { method: "POST", body: { name, description, allowedOrigins: parseOrigins(origins), network: "testnet" } });
      setName(""); setDescription(""); onCreated(r.data);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create application"); }
    finally { setBusy(false); }
  }
  return (
    <Card>
      <CardHeader><CardTitle>Register an application</CardTitle><CardDescription>Your fintech app on Stellar Testnet. Two keys are created with it.</CardDescription></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          <Field label="Name" htmlFor="app-name"><Input id="app-name" required minLength={2} maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="Northwind Wallet" /></Field>
          <Field label="Network" htmlFor="app-net" hint="Radian runs on Stellar Testnet only."><Input id="app-net" value="Stellar Testnet" disabled readOnly /></Field>
          <div className="md:col-span-2"><Field label="Description" htmlFor="app-desc"><Textarea id="app-desc" maxLength={500} value={description} onChange={e => setDescription(e.target.value)} placeholder="What does this app do?" /></Field></div>
          <div className="md:col-span-2"><Field label="Allowed origins" htmlFor="app-origins" hint="One per line, e.g. https://app.example.com. No paths or trailing slash. Publishable keys only work from these browser origins."><Textarea id="app-origins" value={origins} onChange={e => setOrigins(e.target.value)} /></Field></div>
          {error && <p role="alert" className="text-sm text-danger md:col-span-2">{error}</p>}
          <div className="md:col-span-2"><Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create application"}</Button></div>
        </form>
      </CardContent>
    </Card>
  );
}

function AppCard({ app, onChanged }: { app: App; onChanged: () => void }) {
  const [origins, setOrigins] = useState(app.allowed_origins.join("\n"));
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [saved, setSaved] = useState(false);
  const [confirmDisable, setConfirmDisable] = useState(false);
  async function patch(body: Record<string, unknown>) {
    setBusy(true); setError(null); setSaved(false);
    try { await api(`/api/v1/apps/${app.id}`, { method: "PATCH", body }); setSaved(true); setConfirmDisable(false); onChanged(); }
    catch (e) { setError(e instanceof Error ? e.message : "Update failed"); }
    finally { setBusy(false); }
  }
  const dirty = origins.trim() !== app.allowed_origins.join("\n");
  return (
    <Card>
      <CardHeader className="sm:flex-row sm:items-start sm:justify-between">
        <div><CardTitle>{app.name}</CardTitle><CardDescription>{app.description || "No description"}</CardDescription></div>
        <Badge tone={app.status === "active" ? "success" : "warning"}>{app.status}</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid gap-2 text-sm sm:grid-cols-3">
          <div><dt className="text-xs uppercase tracking-wider text-muted">Application ID</dt><dd className="break-all font-mono text-xs">{app.id}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted">Network</dt><dd>Stellar {app.network}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted">Created</dt><dd>{fmtDate(app.created_at)}</dd></div>
        </dl>
        <Field label="Allowed origins" htmlFor={`o-${app.id}`} hint="One per line. Changes apply immediately.">
          <Textarea id={`o-${app.id}`} value={origins} onChange={e => { setOrigins(e.target.value); setSaved(false); }} />
        </Field>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={busy || !dirty} onClick={() => patch({ allowedOrigins: parseOrigins(origins) })}>Save origins</Button>
          {saved && <span className="text-xs text-success" role="status">Saved</span>}
          <span className="flex-1" />
          {app.status === "active" ? (
            confirmDisable ? (
              <>
                <span className="text-xs text-muted">Disabled apps reject every API key.</span>
                <Button size="sm" variant="danger" disabled={busy} onClick={() => patch({ status: "disabled" })}>Confirm disable</Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmDisable(false)}>Cancel</Button>
              </>
            ) : <Button size="sm" variant="danger" onClick={() => setConfirmDisable(true)}>Disable</Button>
          ) : <Button size="sm" variant="secondary" disabled={busy} onClick={() => patch({ status: "active" })}>Re-enable</Button>}
        </div>
      </CardContent>
    </Card>
  );
}

export default function Applications() {
  const { apps, loading, error, reload } = useApps();
  const [reveal, setReveal] = useState<{ app: App; publishableKey: string; secretKey: string } | null>(null);
  return (
    <>
      <PageHeader title="Applications" description="Register the fintech apps that will embed Radian. Each has its own keys, origin allow-list and logs." />
      <div className="space-y-6">
        {reveal && (
          <KeyReveal title={`“${reveal.app.name}” created — save your keys`} onDismiss={() => setReveal(null)}
            keys={[{ label: "Publishable key (safe in browsers on allowed origins)", value: reveal.publishableKey }, { label: "Secret key", value: reveal.secretKey, secret: true }]} />
        )}
        <CreateForm onCreated={r => { setReveal(r); reload(); }} />
        <section aria-labelledby="your-apps" className="space-y-4">
          <h2 id="your-apps" className="text-base font-semibold">Your applications</h2>
          {loading ? <Skeleton className="h-56" /> : error ? <ErrorState message={error} onRetry={reload} /> : apps.length === 0 ? (
            <EmptyState title="No applications yet">Use the form above to register your first one.</EmptyState>
          ) : apps.map(a => <AppCard key={a.id + a.status + a.allowed_origins.join()} app={a} onChanged={reload} />)}
        </section>
        <CodeBlock label="Use a key" language="bash" code={`curl https://YOUR_RADIAN_HOST/api/v1/assets \\\n  -H "Authorization: Bearer rdn_pk_xxxxxxxx_..." \\\n  -H "Origin: https://app.example.com"`} />
      </div>
    </>
  );
}
