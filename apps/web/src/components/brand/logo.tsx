import { cn } from "@/lib/utils";

/**
 * Radian mark: a central ring (the registry) with three orbiting nodes (issuers, applications, investors)
 * joined by radial spokes. Geometric, single-weight, works at 16px (favicon) and as a wordmark companion.
 */
export function RadianMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" role="img" aria-label="Radian" className={className}>
      <circle cx="16" cy="16" r="10.5" stroke="var(--secondary)" strokeOpacity=".55" strokeWidth="1.5" />
      <g stroke="var(--primary)" strokeWidth="1.5" strokeLinecap="round">
        <path d="M16 16 16 5.5" /><path d="M16 16 25.1 21.25" /><path d="M16 16 6.9 21.25" />
      </g>
      <circle cx="16" cy="16" r="3.2" fill="var(--primary)" />
      <circle cx="16" cy="5.5" r="2.4" fill="var(--secondary)" />
      <circle cx="25.1" cy="21.25" r="2.4" fill="var(--text-primary)" />
      <circle cx="6.9" cy="21.25" r="2.4" fill="var(--text-primary)" />
    </svg>
  );
}

export function Wordmark({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <RadianMark size={size} />
      <span className="text-lg font-semibold tracking-tight">Radian</span>
    </span>
  );
}
