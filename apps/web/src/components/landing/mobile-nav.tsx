"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";

type NavLink = readonly [string, string];

export function MobileNav({ links }: { links: readonly NavLink[] }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <>
      <button type="button" aria-label={open ? "Close navigation menu" : "Open navigation menu"} aria-expanded={open} aria-controls="landing-mobile-menu" onClick={() => setOpen(value => !value)} className="grid h-9 w-9 place-items-center rounded-lg border border-border text-muted transition-colors hover:bg-surface-2 hover:text-foreground md:hidden">
        {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
      </button>
      {open && <div className="fixed inset-0 top-[57px] z-40 md:hidden" onClick={() => setOpen(false)}>
        <div className="absolute inset-0 bg-background/75 backdrop-blur-sm" />
        <nav id="landing-mobile-menu" aria-label="Mobile primary" className="relative border-b border-border bg-surface px-5 py-4 shadow-2xl" onClick={event => event.stopPropagation()}>
          <div className="grid gap-1">
            {links.map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground">{label}</a>)}
            <Link href="/docs" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground">Docs</Link>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
            <Link href="/login" onClick={() => setOpen(false)} className="rounded-lg border border-border px-3 py-2.5 text-center text-sm font-medium text-muted hover:bg-surface-2 hover:text-foreground">Sign in</Link>
            <Link href="/demo" onClick={() => setOpen(false)} className="rounded-lg bg-primary px-3 py-2.5 text-center text-sm font-medium text-white hover:bg-[color-mix(in_srgb,var(--primary)_88%,white)]">Live demo</Link>
          </div>
        </nav>
      </div>}
    </>
  );
}
