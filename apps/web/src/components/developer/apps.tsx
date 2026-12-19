"use client";
import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { useApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/state";
import { CodeBlock } from "@/components/dashboard/code-block";

export interface App { id: string; name: string; description: string; allowed_origins: string[]; network: string; status: "active" | "disabled"; created_at: string }
export interface KeyItem { id: string; kind: "publishable" | "secret"; prefix: string; label: string; status: "active" | "revoked"; created_at: string; last_used_at: string | null; revoked_at: string | null }

export function useApps() {
  const r = useApi<App[]>("/api/v1/apps?limit=100");
  return { apps: r.data ?? [], loading: r.loading && !r.data, error: r.error, reload: r.reload };
}

/** Loads apps and tracks one selected app. Renders the right state for loading / error / no apps via `gate`. */
export function useSelectedApp() {
  const { apps, loading, error, reload } = useApps();
  const [id, setId] = useState<string | null>(null);
  useEffect(() => { if (apps.length && (!id || !apps.some(a => a.id === id))) setId(apps[0]!.id); }, [apps, id]);
  const app = apps.find(a => a.id === id) ?? null;
  function gate(children: (app: App) => ReactNode): ReactNode {
    if (loading) return <div className="space-y-3"><Skeleton className="h-10 w-72" /><Skeleton className="h-48" /></div>;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!app) return <NoApps />;
    return children(app);
  }
  return { apps, app, setId, gate, reload };
}

export function NoApps() {
  return (
    <EmptyState title="Create your first application" action={<Button asChild><Link href="/dashboard/developer/applications">Create application</Link></Button>}>
      An application represents your fintech app. It gets its own publishable and secret API keys and an allow-list of browser origins.
    </EmptyState>
  );
}

export function AppPicker({ apps, value, onChange }: { apps: App[]; value: string | null; onChange: (id: string) => void }) {
  if (apps.length < 1) return null;
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="app-picker" className="text-sm text-muted">Application</label>
      <Select id="app-picker" value={value ?? ""} onChange={e => onChange(e.target.value)} className="w-auto min-w-48">
        {apps.map(a => <option key={a.id} value={a.id}>{a.name}{a.status === "disabled" ? " (disabled)" : ""}</option>)}
      </Select>
    </div>
  );
}

/** One-time secret display. Callers must clear it when dismissed; it is never persisted. */
export function KeyReveal({ title, keys, note, onDismiss }: { title: string; keys: { label: string; value: string; secret?: boolean }[]; note?: string; onDismiss: () => void }) {
  return (
    <section aria-live="polite" className="space-y-3 rounded-[var(--radius-card)] border border-warning/40 bg-warning/5 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm text-muted">{note ?? "Copy these now. Radian stores only a keyed hash of each key, so a secret key cannot be shown again."}</p>
        </div>
      </div>
      {keys.map(k => <CodeBlock key={k.label} code={k.value} label={`${k.label}${k.secret ? " — server-side only, never ship to a browser" : ""}`} />)}
      <Button variant="secondary" size="sm" onClick={onDismiss}>I have stored these keys</Button>
    </section>
  );
}
