"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AssetDetails, AssetExplorer, PortfolioWidget, RadianProvider, SubscriptionWidget, TransactionHistory, useAssets } from "@radian/stellar-sdk";
import { Wordmark } from "@/components/brand/logo";
import { CodeBlock } from "@/components/dashboard/code-block";
import { SetupCard } from "@/components/demo/setup-card";
import { DEMO_KEY } from "@/components/demo/config";

type Kind = "AssetExplorer" | "AssetDetails" | "SubscriptionWidget" | "PortfolioWidget" | "TransactionHistory";
const KINDS: { id: Kind; label: string; needsAsset: boolean }[] = [
  { id: "AssetExplorer", label: "Explorer", needsAsset: false },
  { id: "AssetDetails", label: "Details", needsAsset: true },
  { id: "SubscriptionWidget", label: "Subscription", needsAsset: true },
  { id: "PortfolioWidget", label: "Portfolio", needsAsset: false },
  { id: "TransactionHistory", label: "History", needsAsset: false },
];
const ACCENTS = ["#527BFF", "#39C6E6", "#0F766E", "#E5484D", "#F5B94A"];

interface Cfg { kind: Kind; assetId: string; mode: "dark" | "light"; accent: string; radius: number; density: "comfortable" | "compact" }

function snippet(c: Cfg) {
  const prop = KINDS.find((k) => k.id === c.kind)!.needsAsset ? ` assetId="${c.assetId || "<asset-id>"}"` : "";
  return `import { RadianProvider, ${c.kind} } from "@radian/stellar-sdk";

export function InvestSection() {
  return (
    <RadianProvider
      apiKey="rdn_pk_…"
      theme={{ mode: "${c.mode}", accent: "${c.accent}", radius: ${c.radius}, density: "${c.density}" }}
    >
      <${c.kind}${prop} />
    </RadianProvider>
  );
}`;
}

function Preview({ cfg }: { cfg: Cfg }) {
  switch (cfg.kind) {
    case "AssetExplorer": return <AssetExplorer />;
    case "AssetDetails": return cfg.assetId ? <AssetDetails assetId={cfg.assetId} /> : <p className="text-sm text-muted">Choose an asset.</p>;
    case "SubscriptionWidget": return cfg.assetId ? <SubscriptionWidget assetId={cfg.assetId} /> : <p className="text-sm text-muted">Choose an asset.</p>;
    case "PortfolioWidget": return <PortfolioWidget />;
    default: return <TransactionHistory />;
  }
}

function AssetPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { assets, loading, error } = useAssets();
  return (
    <select aria-label="Asset" value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm">
      <option value="">{loading ? "Loading assets…" : error ? "Could not load assets" : assets.length ? "Select an asset" : "No assets yet"}</option>
      {assets.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.symbol})</option>)}
    </select>
  );
}

function Label({ children }: { children: React.ReactNode }) { return <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">{children}</p>; }

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg border border-border bg-surface-2 p-0.5">
      {options.map((o) => (
        <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)}
          className={`flex-1 cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium ${value === o.v ? "bg-primary text-white" : "text-muted hover:text-foreground"}`}>{o.l}</button>
      ))}
    </div>
  );
}

function FakeApp({ invest }: { invest: boolean }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900" style={{ colorScheme: "light" }}>
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 text-sm font-semibold">
        Northwind Wallet
        <span className="flex gap-3 text-xs font-medium text-slate-500"><span>Home</span><span>Cards</span><span>Send</span>{invest ? <span className="rounded-full bg-teal-50 px-2 py-0.5 text-teal-800">Invest</span> : null}</span>
      </div>
      <div className="space-y-3 p-4 text-sm">
        <div className="rounded-xl bg-slate-100 p-3">Payments, cards and transfers</div>
        {invest ? (
          <div className="rounded-xl border border-teal-200 bg-teal-50 p-3">
            <p className="font-semibold text-teal-900">Invest — powered by Radian</p>
            <ul className="mt-1.5 list-disc pl-4 text-xs text-teal-900/90">
              <li>Supported assets and issuer info</li><li>Asset details</li><li>Wallet connection</li><li>Subscription and eligibility</li><li>Transaction history</li>
            </ul>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 p-3 text-xs text-slate-500">No tokenized-asset features.</div>
        )}
      </div>
    </div>
  );
}

function BeforeAfter() {
  return (
    <section aria-labelledby="ba" className="mt-12">
      <h2 id="ba" className="text-xl font-semibold tracking-tight">Before and after integration</h2>
      <p className="mt-1 text-sm text-muted">The same fictional fintech app, without and with Radian.</p>
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-semibold">Before Radian</h3>
          <FakeApp invest={false} />
          <p className="mt-3 text-sm text-muted">To offer tokenized assets on its own, the app team would need to build and maintain:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-muted">
            <li>An asset registry and issuer onboarding</li><li>Asset discovery and detail pages</li><li>Eligibility checks</li>
            <li>Transaction building, wallet signing and verification against Stellar</li><li>Portfolio and history views</li>
          </ul>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold">After Radian</h3>
          <FakeApp invest />
          <p className="mt-3 text-sm text-muted">The Invest section comes from the SDK:</p>
          <CodeBlock className="mt-2" language="tsx" label="5 lines" code={`<RadianProvider apiKey="rdn_pk_…">\n  <AssetExplorer />\n</RadianProvider>`} />
        </div>
      </div>
    </section>
  );
}

export default function Playground() {
  const [cfg, setCfg] = useState<Cfg>({ kind: "AssetExplorer", assetId: "", mode: "dark", accent: "#527BFF", radius: 10, density: "comfortable" });
  const set = <K extends keyof Cfg>(k: K, v: Cfg[K]) => setCfg((c) => ({ ...c, [k]: v }));
  const needsAsset = KINDS.find((k) => k.id === cfg.kind)!.needsAsset;
  const code = useMemo(() => snippet(cfg), [cfg]);
  const theme = useMemo(() => ({ mode: cfg.mode, accent: cfg.accent, radius: cfg.radius, density: cfg.density }), [cfg.mode, cfg.accent, cfg.radius, cfg.density]);

  return (
    <div className="min-h-dvh">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link href="/" aria-label="Radian home"><Wordmark size={24} /></Link>
          <Link href="/demo" className="rounded-lg border border-border px-3 py-1.5 text-sm hover:border-primary/60">Open working demo</Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-3xl font-semibold tracking-tight">Integration playground</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">Pick a widget, tune its appearance, and preview the real SDK running against this Radian instance on Stellar Testnet. Copy the code when it looks right.</p>

        {!DEMO_KEY ? <div className="mt-8"><SetupCard what="The live preview" /></div> : (
          <RadianProvider apiKey={DEMO_KEY} baseUrl="" theme={{ mode: "dark" }} style={{ display: "contents" }}>
            <div className="mt-8 grid gap-6 lg:grid-cols-[300px_1fr]">
              <aside aria-label="Widget settings" className="space-y-4 rounded-[var(--radius-card)] border border-border bg-surface p-4 lg:self-start">
                <div>
                  <Label>Widget</Label>
                  <select aria-label="Widget" value={cfg.kind} onChange={(e) => set("kind", e.target.value as Kind)} className="h-10 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm">
                    {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                  </select>
                </div>
                {needsAsset ? <div><Label>Asset</Label><AssetPicker value={cfg.assetId} onChange={(v) => set("assetId", v)} /></div> : null}
                <div><Label>Theme</Label><Seg label="Theme mode" value={cfg.mode} onChange={(v) => set("mode", v)} options={[{ v: "dark", l: "Dark" }, { v: "light", l: "Light" }]} /></div>
                <div>
                  <Label>Accent</Label>
                  <div className="flex items-center gap-2">
                    {ACCENTS.map((a) => (
                      <button key={a} type="button" aria-label={`Accent ${a}`} aria-pressed={cfg.accent === a} onClick={() => set("accent", a)}
                        className={`h-7 w-7 cursor-pointer rounded-full border-2 ${cfg.accent === a ? "border-foreground" : "border-transparent"}`} style={{ background: a }} />
                    ))}
                    <input type="color" aria-label="Custom accent" value={cfg.accent} onChange={(e) => set("accent", e.target.value.toUpperCase())} className="h-7 w-9 cursor-pointer rounded border border-border bg-transparent" />
                  </div>
                </div>
                <div>
                  <Label>Corner radius: {cfg.radius}px</Label>
                  <input type="range" aria-label="Corner radius" min={0} max={24} value={cfg.radius} onChange={(e) => set("radius", Number(e.target.value))} className="w-full accent-[var(--primary)]" />
                </div>
                <div><Label>Density</Label><Seg label="Density" value={cfg.density} onChange={(v) => set("density", v)} options={[{ v: "comfortable", l: "Comfortable" }, { v: "compact", l: "Compact" }]} /></div>
              </aside>

              <div className="min-w-0 space-y-5">
                <section aria-label="Live preview">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Live preview</p>
                  <RadianProvider apiKey={DEMO_KEY} baseUrl="" theme={theme} className="rounded-[var(--radius-card)] border border-border p-4" style={{ background: cfg.mode === "dark" ? "#080D18" : "#F5F7FC" }}>
                    <Preview cfg={cfg} />
                  </RadianProvider>
                </section>
                <CodeBlock code={code} language="tsx" label="Integration code" />
                <div className="flex flex-wrap gap-3 text-sm">
                  <Link href="/demo" className="rounded-lg bg-primary px-4 py-2 font-medium text-white">Open the working demo</Link>
                  <Link href="/docs" className="rounded-lg border border-border px-4 py-2 hover:border-primary/60">Read the docs</Link>
                </div>
                <p className="text-xs text-muted">Use a publishable key (<code>rdn_pk_…</code>) in the browser. Secret keys must never ship to a client.</p>
              </div>
            </div>
          </RadianProvider>
        )}
        <BeforeAfter />
      </main>
    </div>
  );
}
