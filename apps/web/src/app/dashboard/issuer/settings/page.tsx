"use client";
import { useEffect, useState, type FormEvent } from "react";
import { api, useApi } from "@/lib/api";
import { PageHeader } from "@/components/dashboard/shell";
import type { Org } from "@/components/issuer/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/form";
import { ErrorState, Skeleton } from "@/components/ui/state";
import { Badge } from "@/components/ui/badge";
import { fmtDate } from "@/lib/utils";

export default function OrgSettings() {
  const { data: org, loading, error, reload } = useApi<Org | null>("/api/v1/issuers/me");
  const [f, setF] = useState({ name: "", website: "", description: "", stellarAccount: "" });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [ok, setOk] = useState(false);
  useEffect(() => { if (org) setF({ name: org.name, website: org.website ?? "", description: org.description ?? "", stellarAccount: org.stellar_account ?? "" }); }, [org]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(s => ({ ...s, [k]: e.target.value }));

  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null); setOk(false);
    const body: Record<string, string> = { name: f.name };
    if (f.website) body.website = f.website; if (f.description) body.description = f.description; if (f.stellarAccount) body.stellarAccount = f.stellarAccount;
    try { await api(org ? "/api/v1/issuers/me" : "/api/v1/issuers", { method: org ? "PATCH" : "POST", body }); setOk(true); reload(); }
    catch (x) { setErr(x instanceof Error ? x.message : "Could not save"); } finally { setBusy(false); }
  }
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <>
      <PageHeader title="Organization Settings" description={org ? "Your public issuer profile, shown next to every asset you register." : "Create the organization your assets will be registered under."} />
      {loading && !org ? <Skeleton className="h-72 max-w-2xl" /> : (
        <Card className="max-w-2xl"><CardContent className="pt-5">
          <form onSubmit={save} className="space-y-4" noValidate>
            <Field label="Organization name" htmlFor="name"><Input id="name" required minLength={2} value={f.name} onChange={set("name")} /></Field>
            <Field label="Website" htmlFor="web" hint="Optional. Must be a full URL."><Input id="web" type="url" placeholder="https://" value={f.website} onChange={set("website")} /></Field>
            <Field label="Description" htmlFor="desc"><Textarea id="desc" maxLength={1000} value={f.description} onChange={set("description")} /></Field>
            <Field label="Stellar account" htmlFor="acct" hint="Optional public key (G…) that identifies you on-chain. Never enter a secret key."><Input id="acct" className="font-mono" placeholder="G…" value={f.stellarAccount} onChange={set("stellarAccount")} /></Field>
            {err && <p role="alert" className="text-sm text-danger">{err}</p>}
            {ok && <p role="status" className="text-sm text-success">Saved.</p>}
            <div className="flex items-center gap-3"><Button type="submit" disabled={busy || f.name.trim().length < 2}>{busy ? "Saving…" : org ? "Save changes" : "Create organization"}</Button>
              {org && <span className="text-xs text-muted">Created {fmtDate(org.created_at)} · <Badge tone={org.status === "active" ? "success" : "neutral"}>{org.status}</Badge></span>}</div>
          </form>
        </CardContent></Card>
      )}
    </>
  );
}
