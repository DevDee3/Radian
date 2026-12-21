import * as React from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn("animate-pulse rounded-lg bg-surface-2", className)} />;

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-border bg-surface/40 px-6 py-12 text-center">
      <div className="mb-1 grid h-10 w-10 place-items-center rounded-full border border-border bg-surface-2 text-muted"><Inbox className="h-5 w-5" aria-hidden /></div>
      <p className="text-base font-semibold tracking-tight">{title}</p>
      {children && <p className="max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
      <span>{message}</span>
      {onRetry && <button onClick={onRetry} className="underline underline-offset-2 cursor-pointer">Retry</button>}
    </div>
  );
}
