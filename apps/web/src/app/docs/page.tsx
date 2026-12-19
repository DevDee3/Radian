import Link from "next/link";
import { C, DocTable, DocTitle, H2, Note, P, UL } from "@/components/developer/docs";
import { DOC_PAGES } from "@/components/developer/doc-pages";

export default function Overview() {
  return (
    <>
      <DocTitle title="Radian documentation" lead="Distribution infrastructure for tokenized assets on Stellar: an asset registry, a REST API, a React/TypeScript SDK and Soroban contracts, so a fintech app can offer tokenized assets without building the plumbing." />
      <Note tone="warning" title="Read this first: what Radian is and is not">
        <UL>
          <li><strong>Testnet only.</strong> Everything runs on Stellar Testnet. Nothing has real-world value.</li>
          <li><strong>Demo assets are labelled.</strong> The seeded <C>RDNDEMO</C> asset is flagged <C>is_demo</C>, shown as DEMO everywhere, and has no backing or redemption value.</li>
          <li><strong>Eligibility is simulated.</strong> The check is a demonstration. It is not identity verification, KYC or AML.</li>
          <li><strong>Redemption records intent only.</strong> Radian never moves funds or settles redemptions; the issuer handles settlement off-platform.</li>
          <li><strong>Registering an asset does not issue it.</strong> Radian does not create, back or legally issue the underlying instrument.</li>
          <li><strong>Confirmed means network-verified.</strong> A subscription is <C>confirmed</C> only after Radian reads the transaction from the Stellar network and checks it. A hash returned by a wallet never marks anything successful.</li>
        </UL>
      </Note>
      <H2 id="parts">What is in the box</H2>
      <DocTable head={["Part", "What it does"]} rows={[
        ["Asset registry + REST API", <>Issuers register assets; apps list, check eligibility, prepare and track subscriptions, and request redemptions. See <Link className="text-secondary underline" href="/docs/api">REST API</Link>.</>],
        [<C key="s">@radian/stellar-sdk</C>, <>Typed client plus React widgets and hooks. See <Link className="text-secondary underline" href="/docs/sdk">SDK reference</Link>.</>],
        ["Soroban contracts", <>A registry and a distribution tracker anchoring metadata hashes and verified subscriptions. See <Link className="text-secondary underline" href="/docs/contracts">contracts</Link>.</>],
        ["Issuer & developer consoles", "Register assets, manage distribution and redemptions; register apps, manage keys, read logs."],
        ["/demo and /playground", "A fintech app built only on the SDK, and a before/after view of embedded distribution."],
      ]} />
      <H2 id="pages">Pages</H2>
      <ul className="grid max-w-3xl gap-2 sm:grid-cols-2">
        {DOC_PAGES.slice(1).map(p => <li key={p.href}><Link href={p.href} className="block rounded-[var(--radius-card)] border border-border bg-surface px-4 py-3 text-sm hover:border-primary/60">{p.label}</Link></li>)}
      </ul>
      <P>Most responses use the envelope <C>{`{ "data": ..., "meta"?: ... }`}</C>. Money amounts are decimal strings with up to 7 places (stroops), never floats.</P>
    </>
  );
}
