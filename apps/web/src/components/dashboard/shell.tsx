"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { LogOut, Menu, X } from "lucide-react";
import { Wordmark } from "@/components/brand/logo";
import { api, ApiFail } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/state";

export interface NavItem { href: string; label: string; icon: ComponentType<{ className?: string }>; exact?: boolean; group?: string }
export interface Me { user: { id: string; email: string; role: "issuer" | "developer"; display_name: string }; issuer: { id: string; name: string } | null }

export function DashboardShell({ role, nav, children }: { role: "issuer" | "developer"; nav: NavItem[]; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [open, setOpen] = useState(false);
  const activeItem = nav.find(n => n.exact ? path === n.href : path === n.href || path.startsWith(n.href + "/"));

  useEffect(() => {
    function closeOnEscape(e: KeyboardEvent) { if (e.key === "Escape") setOpen(false); }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  useEffect(() => {
    api<Me>("/api/auth/me").then(r => {
      if (r.data.user.role !== role) router.replace(`/dashboard/${r.data.user.role}`);
      else setMe(r.data);
    }).catch(e => { if (e instanceof ApiFail && e.status === 401) router.replace(`/login?next=${encodeURIComponent(path)}`); });
  }, [role, router, path]);
  useEffect(() => setOpen(false), [path]);

  async function signOut() { await api("/api/auth/logout", { method: "POST" }).catch(() => {}); router.replace("/login"); }

  const sidebar = (
    <nav aria-label={`${role} navigation`} className="flex h-full flex-col gap-1 p-3">
      <Link href="/" className="mb-5 px-2 pt-2"><Wordmark /></Link>
      <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-widest text-muted">{role === "issuer" ? "Issuer console" : "Developer console"}</p>
      {nav.map((n, i) => {
        const active = n.exact ? path === n.href : path === n.href || path.startsWith(n.href + "/");
        return (
          <div key={n.href}>
            {n.group && (i === 0 || nav[i - 1]?.group !== n.group) && <p className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-widest text-muted/70">{n.group}</p>}
            <Link href={n.href} aria-current={active ? "page" : undefined}
              className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors", active ? "bg-primary/12 text-foreground ring-1 ring-primary/30" : "text-muted hover:bg-surface-2 hover:text-foreground")}>
              <n.icon className={cn("h-4 w-4", active && "text-primary")} />{n.label}
            </Link>
          </div>
        );
      })}
      <div className="mt-auto space-y-2 border-t border-border pt-3">
        {me ? <div className="px-3"><p className="truncate text-sm font-medium">{me.user.display_name}</p><p className="truncate text-xs text-muted">{me.user.email}</p></div> : <Skeleton className="mx-3 h-9" />}
        <button onClick={signOut} className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-foreground"><LogOut className="h-4 w-4" />Sign out</button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="sticky top-0 hidden h-screen border-r border-border bg-surface/60 lg:block">{sidebar}</aside>
      <div className="flex items-center justify-between border-b border-border bg-surface/80 px-4 py-3 lg:hidden">
        <div className="flex min-w-0 items-center gap-3"><Wordmark size={24} /><span className="truncate border-l border-border pl-3 text-sm font-medium text-muted">{activeItem?.label ?? (role === "issuer" ? "Issuer console" : "Developer console")}</span></div>
        <button aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="mobile-dashboard-nav" onClick={() => setOpen(o => !o)} className="cursor-pointer rounded-lg p-2 text-muted hover:bg-surface-2">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
      </div>
      {open && <div id="mobile-dashboard-nav" className="fixed inset-0 top-[57px] z-40 bg-background/70 lg:hidden" onClick={() => setOpen(false)}><div className="h-full max-w-sm overflow-y-auto border-r border-border bg-background" onClick={e => e.stopPropagation()}>{sidebar}</div></div>}
      <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">
        {me ? <div className="mx-auto max-w-6xl animate-fade-up">{children}</div> : <div className="mx-auto max-w-6xl space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-40" /><Skeleton className="h-64" /></div>}
      </main>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>{description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}</div>
      {actions}
    </div>
  );
}

export function StatCard({ label, value, hint, loading }: { label: string; value: ReactNode; hint?: string; loading?: boolean }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
      <p className="text-xs font-medium uppercase tracking-wider text-muted">{label}</p>
      {loading ? <Skeleton className="mt-3 h-8 w-20" /> : <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
