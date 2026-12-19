"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/dashboard/shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableWrap, Td, Th } from "@/components/ui/table";
import { CodeBlock } from "@/components/dashboard/code-block";
import { AppPicker, useSelectedApp, type App, type KeyItem } from "@/components/developer/apps";

const widgets: [string, string][] = [
  ["<RadianProvider>", "Wrap once. Props: apiKey, baseUrl, network, wallet, theme."],
  ["<AssetExplorer>", "Grid of distributable assets. onAssetSelect, category, issuerId."],
  ["<AssetDetails assetId>", "Facts, issuer, on-chain anchoring status and disclaimers."],
  ["<SubscriptionWidget assetId>", "Simulated eligibility, amount, wallet signature, network-verified status."],
  ["<PortfolioWidget>", "Verified holdings and redemption requests (intent only)."],
  ["<TransactionHistory>", "Subscriptions with status and Stellar explorer links."],
];

function Guide({ app }: { app: App }) {
  const [prefix, setPrefix] = useState<string | null>(null);
  const [origin, setOrigin] = useState("https://YOUR_RADIAN_HOST");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  useEffect(() => {
    setPrefix(null);
    api<KeyItem[]>(`/api/v1/apps/${app.id}/keys`).then(r => setPrefix(r.data.find(k => k.kind === "publishable" && k.status === "active")?.prefix ?? "")).catch(() => setPrefix(""));
  }, [app.id]);
  const keyHint = prefix ? `${prefix}_…` : "rdn_pk_xxxxxxxx_…";
  const env = `# .env.local — publishable key only; it is safe in the browser on allowed origins\nNEXT_PUBLIC_RADIAN_KEY=${keyHint}   # paste the full key (shown once when created)\nNEXT_PUBLIC_RADIAN_URL=${origin}`;
  const code = `"use client";
import { RadianProvider, AssetExplorer, AssetDetails } from "@radian/stellar-sdk";

export default function Invest() {
  return (
    <RadianProvider
      apiKey={process.env.NEXT_PUBLIC_RADIAN_KEY!}
      baseUrl={process.env.NEXT_PUBLIC_RADIAN_URL}
      network="testnet"
      theme={{ mode: "dark", accent: "#527BFF", radius: 14 }}
    >
      <AssetExplorer />
    </RadianProvider>
  );
}`;
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>1. Install</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <CodeBlock language="bash" code="pnpm add @radian/stellar-sdk @creit.tech/stellar-wallets-kit" />
          <p className="text-xs text-muted">The wallets kit is an optional peer (Varial/Freighter, xBull, Lobstr, WalletConnect for mobile). Skip it if you pass your own wallet adapter. React 18+ required.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>2. Configure for “{app.name}”</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <CodeBlock language="bash" label=".env.local" code={env} />
          <div role="note" className={`rounded-lg border px-3 py-2 text-sm ${app.allowed_origins.length ? "border-border bg-surface text-muted" : "border-warning/40 bg-warning/5 text-warning"}`}>
            {app.allowed_origins.length ? <>Allowed origins: <span className="font-mono text-xs text-foreground">{app.allowed_origins.join(", ")}</span>. The key is rejected from any other browser origin. <Link href="/dashboard/developer/applications" className="underline">Edit</Link></>
              : <>No allowed origins yet: browser requests with this key will be rejected. <Link href="/dashboard/developer/applications" className="underline">Add your site’s origin</Link>.</>}
          </div>
          {prefix === "" && <p className="text-sm text-muted">This app has no active publishable key. <Link href="/dashboard/developer/keys" className="underline">Create one</Link>.</p>}
        </CardContent>
      </Card>
      <Card><CardHeader><CardTitle>3. Embed</CardTitle><CardDescription>Never put a secret key (rdn_sk_) in front-end code; the SDK refuses it.</CardDescription></CardHeader>
        <CardContent><CodeBlock language="tsx" code={code} /></CardContent></Card>
      <Card><CardHeader><CardTitle>Or call the REST API</CardTitle></CardHeader>
        <CardContent><CodeBlock language="bash" code={`curl ${origin}/api/v1/assets \\\n  -H "Authorization: Bearer ${keyHint}" \\\n  -H "Origin: ${app.allowed_origins[0] ?? "https://app.example.com"}"`} /></CardContent></Card>
      <section aria-labelledby="w"><h2 id="w" className="mb-3 text-base font-semibold">Components</h2>
        <TableWrap><Table><thead><tr><Th>Component</Th><Th>Purpose</Th></tr></thead><tbody>{widgets.map(([n, d]) => <tr key={n}><Td className="whitespace-nowrap font-mono text-xs">{n}</Td><Td className="text-muted">{d}</Td></tr>)}</tbody></Table></TableWrap>
      </section>
      <div className="flex flex-wrap gap-3">
        <Button asChild><Link href="/docs/sdk">SDK reference</Link></Button>
        <Button asChild variant="secondary"><Link href="/docs/api">API reference</Link></Button>
        <Button asChild variant="secondary"><Link href="/demo">Working demo</Link></Button>
        <Button asChild variant="secondary"><Link href="/playground">Playground</Link></Button>
      </div>
    </div>
  );
}

export default function Sdk() {
  const { apps, app, setId, gate } = useSelectedApp();
  return (
    <>
      <PageHeader title="SDK integration" description="Everything to embed tokenized-asset distribution in your app, pre-filled for your selected application." actions={<AppPicker apps={apps} value={app?.id ?? null} onChange={setId} />} />
      {gate(a => <Guide app={a} />)}
    </>
  );
}
