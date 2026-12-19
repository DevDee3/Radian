import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/brand/logo";

export function AuthFrame({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="bg-hero relative flex min-h-screen items-center justify-center px-4 py-12">
      <div className="grid-lines pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative w-full max-w-md">
        <Link href="/" className="mb-8 flex justify-center"><Wordmark size={32} /></Link>
        <div className="glass rounded-2xl p-7">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="mb-6 mt-1 text-sm text-muted">{subtitle}</p>
          {children}
        </div>
        <p className="mt-6 text-center text-xs text-muted">Stellar Testnet. Demo environment; no real assets or identities.</p>
      </div>
    </div>
  );
}
