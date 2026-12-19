"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { Wordmark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

import { DOC_PAGES } from "./doc-pages";

export function DocsFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const nav = (
    <nav aria-label="Documentation" className="flex flex-col gap-1 p-3">
      {DOC_PAGES.map(p => {
        const active = path === p.href;
        return <Link key={p.href} href={p.href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
          className={cn("rounded-lg px-3 py-2 text-sm transition-colors", active ? "bg-primary/12 text-foreground ring-1 ring-primary/30" : "text-muted hover:bg-surface-2 hover:text-foreground")}>{p.label}</Link>;
      })}
      <div className="mt-4 space-y-1 border-t border-border pt-3 text-sm">
        <Link href="/dashboard/developer" className="block rounded-lg px-3 py-2 text-muted hover:bg-surface-2 hover:text-foreground">Developer console</Link>
        <Link href="/demo" className="block rounded-lg px-3 py-2 text-muted hover:bg-surface-2 hover:text-foreground">Live demo</Link>
        <Link href="/playground" className="block rounded-lg px-3 py-2 text-muted hover:bg-surface-2 hover:text-foreground">Playground</Link>
      </div>
    </nav>
  );
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/85 px-4 py-3 backdrop-blur sm:px-6">
        <Link href="/" aria-label="Radian home" className="flex items-center gap-3"><Wordmark size={24} /><span className="hidden text-sm text-muted sm:inline">/ Documentation</span></Link>
        <div className="flex items-center gap-3 text-sm">
          <Link href="/login" className="text-muted hover:text-foreground">Sign in</Link>
          <button aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(o => !o)} className="cursor-pointer rounded-lg p-2 text-muted hover:bg-surface-2 lg:hidden">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
        </div>
      </header>
      {open && <div className="fixed inset-x-0 bottom-0 top-[57px] z-20 overflow-y-auto bg-background lg:hidden">{nav}</div>}
      <div className="mx-auto grid max-w-7xl lg:grid-cols-[250px_1fr]">
        <aside className="sticky top-[57px] hidden h-[calc(100vh-57px)] overflow-y-auto border-r border-border lg:block">{nav}</aside>
        <main className="min-w-0 px-4 py-8 sm:px-10 sm:py-10"><article className="max-w-4xl animate-fade-up">{children}</article></main>
      </div>
    </div>
  );
}
