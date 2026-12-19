import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, BookOpen, Boxes, Database, FileCode2, KeyRound, Layers, Network, ShieldCheck, Wallet } from "lucide-react";
import { Wordmark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/dashboard/code-block";
import { LiveStats } from "./live-stats";
import { OrbitDiagram } from "./orbit";

/** Each section carries an angle, the way a radian measures position around a circle. */
export function Section({ id, angle, title, lead, children }: { id: string; angle: string; title: string; lead?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-border py-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="mb-3 font-mono text-xs tracking-widest text-secondary">θ = {angle}</p>
        <h2 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
        {lead && <p className="mt-4 max-w-2xl text-base text-muted">{lead}</p>}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

export function Nav() {
  const links = [["Problem", "#problem"], ["How it works", "#how"], ["Capabilities", "#capabilities"], ["Developers", "#developers"], ["Security", "#security"]];
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
        <Link href="/" aria-label="Radian home"><Wordmark /></Link>
        <nav aria-label="Primary" className="hidden items-center gap-6 text-sm text-muted md:flex">{links.map(([l, h]) => <a key={h} href={h} className="hover:text-foreground">{l}</a>)}<Link href="/docs" className="hover:text-foreground">Docs</Link></nav>
        <div className="flex items-center gap-2"><Button asChild variant="ghost" size="sm"><Link href="/login">Sign in</Link></Button><Button asChild size="sm"><Link href="/demo">Live demo</Link></Button></div>
      </div>
      <nav aria-label="Sections" className="flex gap-5 overflow-x-auto border-t border-border px-5 py-2 text-sm text-muted md:hidden">{links.map(([l, h]) => <a key={h} href={h} className="whitespace-nowrap">{l}</a>)}<Link href="/docs" className="whitespace-nowrap">Docs</Link></nav>
    </header>
  );
}

export function Hero() {
  return (
    <div className="bg-hero relative overflow-hidden">
      <div className="grid-lines pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1 text-xs text-muted"><span className="h-1.5 w-1.5 rounded-full bg-secondary" />Distribution infrastructure on Stellar Testnet</p>
          <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">Tokenized Assets. Everywhere They Need to Be.</h1>
          <p className="mt-6 max-w-xl text-lg text-muted">One integration to connect financial applications with tokenized assets on Stellar. Discover, integrate and distribute through a unified infrastructure layer.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><a href="#how">Explore Infrastructure <ArrowRight className="h-4 w-4" /></a></Button>
            <Button asChild size="lg" variant="secondary"><Link href="/docs"><BookOpen className="h-4 w-4" />Read Documentation</Link></Button>
          </div>
        </div>
        <OrbitDiagram className="mx-auto w-full max-w-md" />
      </div>
    </div>
  );
}

export function Problem() {
  const rows = [
    ["Every integration is bespoke", "Each app re-implements asset discovery, trustlines, eligibility and payment checks against each issuer."],
    ["Issuers reach apps one at a time", "Distribution depends on bilateral deals, so tokenized assets stay where they were issued."],
    ["Confirmation is easy to get wrong", "Treating a wallet-returned hash as a settled payment is the most common way a distribution flow lies to its users."],
  ];
  return (
    <Section id="problem" angle="0" title="Tokenized assets exist. Distribution is the gap." lead="Issuance is solved on Stellar. Getting those assets in front of the applications where people actually transact is not.">
      <div className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-border bg-border md:grid-cols-3">
        {rows.map(([t, d], i) => <div key={t} className="bg-surface p-6"><p className="font-mono text-xs text-secondary">0{i + 1}</p><h3 className="mt-3 font-semibold">{t}</h3><p className="mt-2 text-sm text-muted">{d}</p></div>)}
      </div>
    </Section>
  );
}

export function How() {
  const steps = [
    ["Issuer registers", "An issuer lists an existing Stellar asset with its metadata, eligibility rules and treasury. The metadata hash can be anchored on a Soroban registry contract."],
    ["Application integrates", "A fintech app adds the SDK with a publishable key. Registered, active assets appear through one client or ready-made React components."],
    ["Investor subscribes", "The wallet signs a real Stellar payment. Radian reads the transaction from the network and only then marks it confirmed."],
    ["Record is written", "A confirmed subscription is recorded on the Soroban distribution contract, so the result can be checked outside Radian."],
  ];
  return (
    <Section id="how" angle="π/6" title="How Radian works" lead="Four steps, each one verifiable.">
      <ol className="relative grid gap-6 md:grid-cols-4">
        {steps.map(([t, d], i) => (
          <li key={t} className="relative rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <span className="grid h-8 w-8 place-items-center rounded-full border border-primary/50 bg-primary/10 text-sm font-semibold text-primary">{i + 1}</span>
            <h3 className="mt-4 font-semibold">{t}</h3><p className="mt-2 text-sm text-muted">{d}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function Capabilities() {
  const caps = [
    [Database, "Asset registry", "Discoverable, versioned metadata with a committed hash for each asset."],
    [Network, "REST API", "Assets, eligibility, subscriptions, redemptions and portfolio, with per-key rate limits."],
    [Boxes, "@radian/stellar-sdk", "A typed client plus React widgets and hooks. Browser keys can never be secret keys."],
    [Wallet, "Wallet connection", "Stellar Wallets Kit with WalletConnect, so mobile wallets work, not only extensions."],
    [FileCode2, "Soroban contracts", "A registry contract and a distribution contract that rejects duplicate records."],
    [KeyRound, "Key management", "Generate, rotate and revoke keys. Secrets are hashed and shown once."],
  ] as const;
  return (
    <Section id="capabilities" angle="π/3" title="Infrastructure capabilities" lead="Everything an application needs to offer tokenized assets, and nothing it has to build twice.">
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {caps.map(([Icon, t, d]) => <li key={t} className="rounded-[var(--radius-card)] border border-border bg-surface p-5 transition-colors hover:border-primary/50"><Icon className="h-5 w-5 text-primary" /><h3 className="mt-4 font-semibold">{t}</h3><p className="mt-2 text-sm text-muted">{d}</p></li>)}
      </ul>
    </Section>
  );
}

const SNIPPET = `import { RadianProvider, AssetExplorer, SubscriptionWidget } from "@radian/stellar-sdk/react";
import { createWalletsKitAdapter } from "@radian/stellar-sdk/wallets";

export function Assets() {
  return (
    <RadianProvider apiKey={process.env.NEXT_PUBLIC_RADIAN_KEY!} wallet={createWalletsKitAdapter()}>
      <AssetExplorer />
    </RadianProvider>
  );
}`;

export function Developers() {
  return (
    <Section id="developers" angle="π/2" title="One integration, working inside your app" lead="The demo is a separate fintech app that uses only the SDK and the public API. It never touches Radian's database.">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <CodeBlock code={SNIPPET} language="tsx" label="app/assets.tsx" />
        <div className="space-y-4">
          <p className="text-sm text-muted">Use the components as they are, or call the client and build your own interface.</p>
          <div className="flex flex-wrap gap-3"><Button asChild><Link href="/demo">Open the demo app</Link></Button><Button asChild variant="secondary"><Link href="/playground">Integration playground</Link></Button><Button asChild variant="ghost"><Link href="/docs/quickstart">Quickstart</Link></Button></div>
        </div>
      </div>
    </Section>
  );
}

export function Ecosystem() {
  const cats = ["Treasury & money market", "Credit & bonds", "Real estate", "Commodities", "Equity", "Funds"];
  return (
    <Section id="ecosystem" angle="2π/3" title="Supported asset ecosystem" lead="Classic Stellar assets and Soroban token contracts can be registered. Radian lists what issuers register; it does not issue or back anything.">
      <div className="flex flex-wrap gap-2">{cats.map(c => <span key={c} className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-sm text-muted">{c}</span>)}</div>
      <div className="mt-8"><LiveStats /></div>
    </Section>
  );
}

export function Security() {
  const items = [
    [ShieldCheck, "Network-verified confirmation", "A subscription is confirmed only from what Horizon reports: source, memo, destination, asset and amount."],
    [KeyRound, "Keys that cannot leak", "Secret keys are HMAC-hashed and shown once. Publishable keys are bound to allowed origins; secret keys refuse browser requests."],
    [Wallet, "Wallet proof for investors", "Portfolio access needs a signed, never-submittable challenge transaction from the wallet."],
    [Layers, "Row-level security", "Every table has RLS enabled with no policies; data is reachable only through the server."],
  ] as const;
  return (
    <Section id="security" angle="5π/6" title="Security and architecture" lead="Boundaries are explicit, and so are the limits.">
      <div className="grid gap-4 md:grid-cols-2">{items.map(([Icon, t, d]) => <div key={t} className="flex gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-5"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-secondary" /><div><h3 className="font-semibold">{t}</h3><p className="mt-1.5 text-sm text-muted">{d}</p></div></div>)}</div>
      <p className="mt-6 max-w-3xl rounded-lg border border-warning/30 bg-warning/5 p-4 text-sm text-foreground/85"><strong className="text-warning">Testnet only.</strong> Eligibility checks are simulated, demo assets are labelled and have no value, and redemption requests record intent without moving funds.</p>
    </Section>
  );
}

export function DocsCta() {
  return (
    <section className="border-t border-border bg-hero py-20">
      <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Start with the documentation</h2>
        <p className="mt-4 text-muted">API reference, SDK components, the subscription lifecycle and how to run your own deployment.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3"><Button asChild size="lg"><Link href="/docs">Read Documentation</Link></Button><Button asChild size="lg" variant="secondary"><Link href="/register">Create an account</Link></Button></div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border py-10">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 text-sm text-muted sm:px-8">
        <Wordmark size={22} />
        <nav aria-label="Footer" className="flex flex-wrap gap-5"><Link href="/docs">Docs</Link><Link href="/demo">Demo</Link><Link href="/playground">Playground</Link><Link href="/login">Sign in</Link></nav>
        <p className="w-full text-xs">Radian is infrastructure for developers and financial businesses. Stellar Testnet only; nothing here is an offer or advice.</p>
      </div>
    </footer>
  );
}
