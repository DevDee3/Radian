"use client";
import Link from "next/link";
import { AssetExplorer } from "@radian/stellar-sdk";
import { useRouter } from "next/navigation";
import { PoweredBy } from "@/components/demo/shell";

export default function DemoHome() {
  const router = useRouter();
  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-gradient-to-br from-teal-700 to-teal-900 p-6 text-white md:p-9">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-100">Northwind Wallet · sample app</p>
        <h1 className="mt-2 max-w-xl text-3xl font-semibold tracking-tight md:text-4xl">Your money, now with an Invest tab.</h1>
        <p className="mt-3 max-w-xl text-sm text-teal-50/90">
          This is a fictional fintech app. Everything under Invest — discovery, asset details, eligibility, subscription, portfolio and activity — is rendered by the Radian SDK. Northwind built none of that infrastructure.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/demo/explore" className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-teal-900">Explore assets</Link>
          <Link href="/playground" className="rounded-xl border border-white/40 px-4 py-2.5 text-sm font-semibold text-white">See how it&apos;s embedded</Link>
        </div>
      </section>

      <section aria-labelledby="try" className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 id="try" className="font-semibold">Try it in under a minute</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li>Browse assets below. No wallet or sign-in needed to look around.</li>
          <li>Open an asset and connect a Stellar Testnet wallet (mobile wallets work via WalletConnect).</li>
          <li>Run the simulated eligibility check, enter an amount, review and sign.</li>
          <li>Watch the transaction get verified on Stellar, then see it in Portfolio and Activity.</li>
        </ol>
        <p className="mt-3 text-xs text-slate-500">Demo assets only. Eligibility is simulated. Nothing here is investment advice.</p>
      </section>

      <section aria-labelledby="inv">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <h2 id="inv" className="text-lg font-semibold">Invest</h2>
          <PoweredBy />
        </div>
        <AssetExplorer onAssetSelect={(a) => router.push(`/demo/assets/${a.id}`)} />
      </section>
    </div>
  );
}
