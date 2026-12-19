"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import type { MyAsset } from "./types";

type Status = "draft" | "active" | "paused";

export function StatusSelect({ asset, onChanged }: { asset: MyAsset; onChanged: () => void }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  async function change(v: Status) {
    setBusy(true); setErr(null);
    try { await api(`/api/v1/assets/${asset.id}`, { method: "PATCH", body: { distributionStatus: v } }); onChanged(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); } finally { setBusy(false); }
  }
  return (
    <div>
      <Select aria-label={`Distribution status for ${asset.symbol}`} className="w-32 py-1.5" disabled={busy} value={asset.distribution_status ?? "draft"} onChange={e => change(e.target.value as Status)}>
        <option value="draft">Draft</option><option value="active">Active</option><option value="paused">Paused</option>
      </Select>
      {err && <p role="alert" className="mt-1 max-w-48 text-xs text-danger">{err}</p>}
    </div>
  );
}

export function AnchorButton({ asset, onChanged }: { asset: MyAsset; onChanged: () => void }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  async function anchor() {
    setBusy(true); setErr(null);
    try { await api(`/api/v1/assets/${asset.id}/anchor`, { method: "POST" }); onChanged(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Failed"); } finally { setBusy(false); }
  }
  return (
    <div>
      <Button size="sm" variant="secondary" disabled={busy} onClick={anchor}>{busy ? "Anchoring…" : asset.anchored_on_chain ? "Re-anchor metadata" : "Anchor on Soroban"}</Button>
      {err && <p role="alert" className="mt-1 max-w-64 text-xs text-danger">{err}</p>}
    </div>
  );
}
