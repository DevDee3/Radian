"use client";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useApi } from "@/lib/api";
import { explorerTx, payLabel, shortHash } from "@/lib/utils";
import { PageHeader } from "@/components/dashboard/shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/form";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/state";
import { CodeBlock } from "@/components/dashboard/code-block";

interface Asset {
  id: string; name: string; symbol: string; category: string; description: string; kind: "classic" | "soroban"; issuer_name?: string;
  stellar_asset_code: string | null; stellar_asset_issuer: string | null; contract_address: string | null; reference_url: string | null;
  min_subscription: string; price_per_unit: string; payment_asset: string; is_demo: boolean; anchored_on_chain: boolean; onchain_tx_hash: string | null;
  eligibility: { requireDemoKyc: boolean; minAmount: string | null; allowedRegions: string[] }; disclaimer: string;
}
const LIMIT = 12;

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return <div className="grid gap-0.5 border-b border-border/60 py-2.5 sm:grid-cols-[150px_1fr]"><dt className="text-xs uppercase tracking-wider text-muted">{k}</dt><dd className="min-w-0 break-words text-sm">{children}</dd></div>;
}

function Drawer({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={onClose}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${asset.name} details`} onClick={e => e.stopPropagation()}
        className="h-full w-full max-w-lg overflow-y-auto border-l border-border bg-background p-5 outline-none sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div><h2 className="text-xl font-semibold">{asset.name}</h2><p className="text-sm text-muted">{asset.symbol} · {asset.category}</p></div>
          <button aria-label="Close details" onClick={onClose} className="cursor-pointer rounded-lg p-2 text-muted hover:bg-surface-2"><X className="h-5 w-5" /></button>
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          {asset.is_demo && <Badge tone="warning">DEMO · Testnet</Badge>}
          <Badge tone={asset.anchored_on_chain ? "success" : "neutral"}>{asset.anchored_on_chain ? "Anchored on-chain" : "Not anchored on-chain"}</Badge>
          <Badge tone="cyan">{asset.kind}</Badge>
        </div>
        {asset.description && <p className="mb-4 text-sm text-muted">{asset.description}</p>}
        <dl>
          <Row k="Asset ID"><span className="font-mono text-xs">{asset.id}</span></Row>
          <Row k="Issuer">{asset.issuer_name ?? "—"}</Row>
          {asset.kind === "classic" ? <Row k="Stellar asset"><span className="font-mono text-xs">{asset.stellar_asset_code}:{asset.stellar_asset_issuer}</span></Row>
            : <Row k="Contract"><span className="font-mono text-xs">{asset.contract_address}</span></Row>}
          <Row k="Price per unit">{asset.price_per_unit} {payLabel(asset.payment_asset)}</Row>
          <Row k="Min subscription">{asset.min_subscription} {payLabel(asset.payment_asset)}</Row>
          <Row k="Eligibility">{asset.eligibility.requireDemoKyc ? "Simulated demo check" : "No check"}{asset.eligibility.allowedRegions.length ? ` · regions ${asset.eligibility.allowedRegions.join(", ")}` : ""}</Row>
          {asset.onchain_tx_hash && <Row k="Registry tx"><a className="font-mono text-xs text-secondary underline" href={explorerTx(asset.onchain_tx_hash)} target="_blank" rel="noreferrer">{shortHash(asset.onchain_tx_hash)}</a></Row>}
          {asset.reference_url && <Row k="Reference"><a className="break-all text-secondary underline" href={asset.reference_url} target="_blank" rel="noreferrer">{asset.reference_url}</a></Row>}
        </dl>
        <p className="my-4 rounded-lg border border-border bg-surface p-3 text-xs text-muted">{asset.disclaimer}</p>
        <CodeBlock language="tsx" label="Embed this asset" code={`<AssetDetails assetId="${asset.id}" />\n<SubscriptionWidget assetId="${asset.id}" />`} />
      </div>
    </div>
  );
}

export default function AssetExplorer() {
  const [page, setPage] = useState(1); const [category, setCategory] = useState("");
  const { data, meta, loading, error, reload } = useApi<Asset[]>(`/api/v1/assets?page=${page}&limit=${LIMIT}${category ? `&category=${encodeURIComponent(category)}` : ""}`);
  const [cats, setCats] = useState<string[]>([]);
  const [open, setOpen] = useState<Asset | null>(null);
  useEffect(() => { if (data) setCats(c => [...new Set([...c, ...data.map(a => a.category)])].sort()); }, [data]);
  const pages = Math.max(1, Math.ceil((meta?.total ?? 0) / LIMIT));
  return (
    <>
      <PageHeader title="Asset Explorer" description="Assets that issuers have opened for distribution. These are the assets your app can show and subscribe to."
        actions={<div className="flex items-center gap-2"><label htmlFor="cat" className="text-sm text-muted">Category</label>
          <Select id="cat" className="w-auto" value={category} onChange={e => { setCategory(e.target.value); setPage(1); }}><option value="">All</option>{cats.map(c => <option key={c}>{c}</option>)}</Select></div>} />
      {error ? <ErrorState message={error} onRetry={reload} /> : !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-44" />)}</div>
      ) : data.length === 0 ? <EmptyState title="No active assets">{category ? "Nothing in this category." : "No issuer has opened an asset for distribution yet. Run `pnpm db:seed` to add the labelled demo asset."}</EmptyState> : (
        <div className="space-y-4">
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.map(a => (
              <li key={a.id}>
                <button onClick={() => setOpen(a)} className="flex h-full w-full cursor-pointer flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-5 text-left transition-colors hover:border-primary/60">
                  <div className="flex items-start justify-between gap-2"><div><p className="font-semibold">{a.name}</p><p className="text-xs text-muted">{a.symbol} · {a.category}</p></div>{a.is_demo && <Badge tone="warning">DEMO</Badge>}</div>
                  <p className="line-clamp-2 text-sm text-muted">{a.description || "No description"}</p>
                  <div className="mt-auto flex items-center justify-between text-xs text-muted"><span>{a.price_per_unit} {payLabel(a.payment_asset)} / unit</span><Badge tone={a.anchored_on_chain ? "success" : "neutral"}>{a.anchored_on_chain ? "Anchored" : "Not anchored"}</Badge></div>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between text-sm text-muted">
            <span>Page {page} of {pages} · {meta?.total ?? 0} assets</span>
            <span className="flex gap-2"><Button size="sm" variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= pages || loading} onClick={() => setPage(p => p + 1)}>Next</Button></span>
          </div>
        </div>
      )}
      {open && <Drawer asset={open} onClose={() => setOpen(null)} />}
    </>
  );
}
