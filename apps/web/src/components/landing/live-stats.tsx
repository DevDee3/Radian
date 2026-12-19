"use client";
import { useEffect, useState } from "react";

interface Stats { issuers: string; active_assets: string; applications: string; confirmed_subscriptions: string; pending_subscriptions: string; redemption_requests: string }

/** Real counts from this deployment's database. Zero is shown as zero; nothing is padded. */
export function LiveStats() {
  const [s, setS] = useState<Stats | null>(null); const [failed, setFailed] = useState(false);
  useEffect(() => { fetch("/api/v1/stats").then(r => r.ok ? r.json() : Promise.reject()).then(j => setS(j.data)).catch(() => setFailed(true)); }, []);
  const items: [string, string | undefined][] = [
    ["Issuers", s?.issuers], ["Active assets", s?.active_assets], ["Integrated applications", s?.applications],
    ["Confirmed subscriptions", s?.confirmed_subscriptions], ["Redemption requests", s?.redemption_requests],
  ];
  return (
    <div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-border bg-border sm:grid-cols-3 lg:grid-cols-5">
        {items.map(([k, v]) => (
          <div key={k} className="bg-surface p-5"><dt className="text-xs uppercase tracking-wider text-muted">{k}</dt>
            <dd className="mt-2 text-3xl font-semibold tabular-nums">{failed ? "–" : v ?? <span className="inline-block h-8 w-10 animate-pulse rounded bg-surface-2" />}</dd></div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted">{failed ? "Statistics are unavailable right now." : "Live counts from this deployment on Stellar Testnet. Subscriptions count as confirmed only after network verification."}</p>
    </div>
  );
}
