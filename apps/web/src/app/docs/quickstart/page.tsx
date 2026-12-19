import Link from "next/link";
import { C, Code, DocTitle, H2, Note, P } from "@/components/developer/docs";

export default function Quickstart() {
  return (
    <>
      <DocTitle title="Quickstart" lead="From zero to a working asset list in your own app." />
      <H2 id="account">1. Create a developer account and application</H2>
      <P>Register at <Link className="text-secondary underline" href="/register">/register</Link> with the <C>developer</C> role, then open <Link className="text-secondary underline" href="/dashboard/developer/applications">Applications</Link> and register your app. Add the origin(s) your front-end runs on (for local work, <C>http://localhost:3000</C>).</P>
      <Note tone="warning" title="Save your keys">The publishable key (<C>rdn_pk_…</C>) and secret key (<C>rdn_sk_…</C>) are shown once. Radian stores only a keyed hash.</Note>
      <H2 id="call">2. Call the API</H2>
      <Code language="bash" code={`curl https://YOUR_RADIAN_HOST/api/v1/assets \\
  -H "Authorization: Bearer rdn_pk_xxxxxxxx_..." \\
  -H "Origin: https://app.example.com"`} />
      <P>From a server, use the secret key and send no <C>Origin</C> header. A secret key presented with an <C>Origin</C> header is rejected.</P>
      <H2 id="sdk">3. Embed the widgets</H2>
      <Code language="bash" code="pnpm add @radian/stellar-sdk @creit.tech/stellar-wallets-kit" />
      <Code language="tsx" code={`"use client";
import { RadianProvider, AssetExplorer } from "@radian/stellar-sdk";

export default function InvestmentPage() {
  return (
    <RadianProvider apiKey={process.env.NEXT_PUBLIC_RADIAN_KEY!} baseUrl={process.env.NEXT_PUBLIC_RADIAN_URL} network="testnet">
      <AssetExplorer />
    </RadianProvider>
  );
}`} />
      <H2 id="try">4. Try it without a wallet</H2>
      <P>The <Link className="text-secondary underline" href="/demo">/demo</Link> app has a no-wallet path that browses assets and runs the simulated eligibility step. Subscribing needs a Stellar Testnet wallet (Varial/Freighter, xBull, Lobstr or any WalletConnect wallet) funded from <C>friendbot</C>.</P>
      <P>Or use the <Link className="text-secondary underline" href="/playground">playground</Link> to see the same page before and after embedding, and to tune widget appearance.</P>
    </>
  );
}
