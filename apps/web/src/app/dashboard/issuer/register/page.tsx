"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/dashboard/shell";
import { OrgGate } from "@/components/issuer/org-gate";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";

const CATEGORIES = ["Treasury & money market", "Credit & bonds", "Real estate", "Commodities", "Equity", "Funds", "Other"];

function Form() {
  const router = useRouter();
  const [f, setF] = useState({
    name: "", symbol: "", category: CATEGORIES[0], description: "", kind: "classic" as "classic" | "soroban", code: "", issuer: "", contract: "", referenceUrl: "",
    minSubscription: "10", pricePerUnit: "1", paymentAsset: "native", treasury: "", status: "draft", requireKyc: true, regions: "", isDemo: false,
  });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(s => ({ ...s, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    const body: Record<string, unknown> = {
      name: f.name, symbol: f.symbol, category: f.category, description: f.description, kind: f.kind, network: "testnet",
      minSubscription: f.minSubscription, pricePerUnit: f.pricePerUnit, paymentAsset: f.paymentAsset, treasuryAccount: f.treasury, distributionStatus: f.status, isDemo: f.isDemo,
      eligibility: { requireDemoKyc: f.requireKyc, minAmount: null, allowedRegions: f.regions.split(",").map(s => s.trim().toUpperCase()).filter(Boolean) },
    };
    if (f.kind === "classic") { body.stellarAssetCode = f.code; body.stellarAssetIssuer = f.issuer; } else body.contractAddress = f.contract;
    if (f.referenceUrl) body.referenceUrl = f.referenceUrl;
    try { const r = await api<{ id: string }>("/api/v1/assets", { method: "POST", body }); router.push(`/dashboard/issuer/assets/${r.data.id}`); }
    catch (x) { setErr(x instanceof Error ? x.message : "Could not register asset"); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-6" noValidate>
      <Card><CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
        <Field label="Asset name" htmlFor="n"><Input id="n" required value={f.name} onChange={set("name")} /></Field>
        <Field label="Symbol" htmlFor="s" hint="Letters and digits, up to 12."><Input id="s" required maxLength={12} value={f.symbol} onChange={set("symbol")} /></Field>
        <Field label="Category" htmlFor="c"><Select id="c" value={f.category} onChange={set("category")}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Asset reference URL" htmlFor="r" hint="Optional. Link to the issuer's own documentation."><Input id="r" type="url" placeholder="https://" value={f.referenceUrl} onChange={set("referenceUrl")} /></Field>
        <div className="sm:col-span-2"><Field label="Description" htmlFor="d"><Textarea id="d" value={f.description} onChange={set("description")} /></Field></div>
      </CardContent></Card>

      <Card><CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
        <Field label="Stellar network" htmlFor="net" hint="Testnet only in this build."><Input id="net" disabled value="Testnet" /></Field>
        <Field label="Asset type" htmlFor="k"><Select id="k" value={f.kind} onChange={set("kind")}><option value="classic">Classic asset (CODE + issuer)</option><option value="soroban">Soroban token contract</option></Select></Field>
        {f.kind === "classic" ? (<>
          <Field label="Asset code" htmlFor="code"><Input id="code" required maxLength={12} value={f.code} onChange={set("code")} /></Field>
          <Field label="Asset issuer" htmlFor="iss"><Input id="iss" required className="font-mono" placeholder="G…" value={f.issuer} onChange={set("issuer")} /></Field>
        </>) : <div className="sm:col-span-2"><Field label="Contract address" htmlFor="ct"><Input id="ct" required className="font-mono" placeholder="C…" value={f.contract} onChange={set("contract")} /></Field></div>}
        <div className="sm:col-span-2"><Field label="Treasury account" htmlFor="tr" hint="Public key that receives subscription payments. Never enter a secret key."><Input id="tr" required className="font-mono" placeholder="G…" value={f.treasury} onChange={set("treasury")} /></Field></div>
      </CardContent></Card>

      <Card><CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
        <Field label="Minimum subscription" htmlFor="m"><Input id="m" inputMode="decimal" required value={f.minSubscription} onChange={set("minSubscription")} /></Field>
        <Field label="Price per unit" htmlFor="p"><Input id="p" inputMode="decimal" required value={f.pricePerUnit} onChange={set("pricePerUnit")} /></Field>
        <Field label="Payment asset" htmlFor="pa" hint="'native' for XLM, or CODE:ISSUER."><Input id="pa" className="font-mono" value={f.paymentAsset} onChange={set("paymentAsset")} /></Field>
        <Field label="Distribution status" htmlFor="st"><Select id="st" value={f.status} onChange={set("status")}><option value="draft">Draft (hidden from apps)</option><option value="active">Active</option><option value="paused">Paused</option></Select></Field>
        <Field label="Allowed regions" htmlFor="rg" hint="Optional, comma-separated ISO codes, e.g. NG, GB."><Input id="rg" value={f.regions} onChange={set("regions")} /></Field>
        <div className="space-y-3 pt-6 text-sm">
          <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={f.requireKyc} onChange={e => setF(s => ({ ...s, requireKyc: e.target.checked }))} />Require the simulated eligibility check</label>
          <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={f.isDemo} onChange={e => setF(s => ({ ...s, isDemo: e.target.checked }))} />Mark as DEMO asset (labelled everywhere)</label>
        </div>
      </CardContent></Card>

      <p className="rounded-lg border border-border bg-surface p-3 text-sm text-muted">Registering an asset on Radian does not create, back or legally issue the underlying financial instrument. It lists metadata so applications can discover and distribute an asset that already exists.</p>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <Button type="submit" size="lg" disabled={busy}>{busy ? "Registering…" : "Register asset"}</Button>
    </form>
  );
}
export default function RegisterAsset() {
  return (<><PageHeader title="Register Asset" description="Add an existing Stellar asset to the Radian registry." /><OrgGate>{() => <Form />}</OrgGate></>);
}
