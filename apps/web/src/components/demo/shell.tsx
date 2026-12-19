"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RadianProvider, useRadian } from "@radian/stellar-sdk";
import { BarChart3, Home, Receipt, Search, Wallet, Wallet2 } from "lucide-react";
import { DEMO_KEY } from "./config";
import { SetupCard } from "./setup-card";

const NAV = [
  { href: "/demo", label: "Home", icon: Home, exact: true },
  { href: "/demo/explore", label: "Invest", icon: Search },
  { href: "/demo/portfolio", label: "Portfolio", icon: BarChart3 },
  { href: "/demo/transactions", label: "Activity", icon: Receipt },
  { href: "/demo/wallet", label: "Wallet", icon: Wallet },
];

function active(path: string, n: (typeof NAV)[number]) {
  return n.exact ? path === n.href : path === n.href || path.startsWith(n.href + "/") || (n.href === "/demo/explore" && path.startsWith("/demo/assets"));
}

function WalletPill() {
  const { address, connect, connecting } = useRadian();
  return address ? (
    <Link href="/demo/wallet" className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
      {address.slice(0, 4)}…{address.slice(-4)}
    </Link>
  ) : (
    <button onClick={() => void connect()} disabled={connecting} className="cursor-pointer rounded-full bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
      {connecting ? "Connecting…" : "Connect wallet"}
    </button>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
          <Link href="/demo" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-teal-700 text-white"><Wallet2 className="h-4 w-4" aria-hidden /></span>
            Northwind Wallet
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={active(path, n) ? "page" : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${active(path, n) ? "bg-teal-50 text-teal-800" : "text-slate-600 hover:text-slate-900"}`}>{n.label}</Link>
            ))}
          </nav>
          {DEMO_KEY ? <WalletPill /> : null}
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-28 md:pb-10">{children}</main>
      <footer className="hidden border-t border-slate-200 py-5 text-center text-xs text-slate-500 md:block">
        Northwind Wallet is a fictional sample app. Its Invest section is embedded with the Radian SDK. Testnet · demo assets only · not investment advice.
      </footer>
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV.map((n) => {
          const on = active(path, n);
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${on ? "text-teal-700" : "text-slate-500"}`}>
              <n.icon className="h-5 w-5" aria-hidden />{n.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

/** Independent-app chrome (light, teal) + the single RadianProvider that powers every Invest widget. */
export function DemoShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900" style={{ colorScheme: "light" }}>
      {DEMO_KEY ? (
        <RadianProvider apiKey={DEMO_KEY} baseUrl="" theme={{ mode: "light", accent: "#0F766E", radius: 14 }} style={{ display: "contents" }}>
          <Frame>{children}</Frame>
        </RadianProvider>
      ) : (
        <>
          <header className="border-b border-slate-200 bg-white px-4 py-3 font-semibold">Northwind Wallet</header>
          <main className="flex-1 px-4 py-10"><SetupCard what="The demo app" /></main>
        </>
      )}
    </div>
  );
}

export function PoweredBy({ className = "" }: { className?: string }) {
  return (
    <p className={`inline-flex items-center gap-1.5 text-xs text-slate-500 ${className}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-teal-600" aria-hidden /> Invest section powered by <a href="/" className="font-semibold text-slate-700 underline-offset-2 hover:underline">Radian</a> · Stellar Testnet
    </p>
  );
}

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {sub ? <p className="mt-1 text-sm text-slate-600">{sub}</p> : null}
    </div>
  );
}
