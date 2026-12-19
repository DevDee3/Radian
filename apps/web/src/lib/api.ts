"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export class ApiFail extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly details?: unknown) { super(message); }
}

export interface Envelope<T> { data: T; meta?: { page: number; limit: number; total: number } }

/** Same-origin call to the Radian REST API using the dashboard session cookie. */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<Envelope<T>> {
  const res = await fetch(path, {
    method: init.method ?? "GET",
    headers: init.body !== undefined ? { "content-type": "application/json" } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    credentials: "same-origin",
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const e = json?.error;
    const detail = Array.isArray(e?.details) ? ` (${e.details.map((d: { path: string; message: string }) => `${d.path}: ${d.message}`).join("; ")})` : "";
    throw new ApiFail(res.status, e?.code ?? "error", `${e?.message ?? `Request failed (${res.status})`}${detail}`, e?.details);
  }
  return json as Envelope<T>;
}

/** Fetch-on-mount hook. Pass null to skip. `reload()` refetches without clearing existing data. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [meta, setMeta] = useState<Envelope<T>["meta"]>();
  const [loading, setLoading] = useState(path !== null);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const load = useCallback(async () => {
    if (path === null) return;
    const mine = ++seq.current;
    setLoading(true); setError(null);
    try {
      const r = await api<T>(path);
      if (mine === seq.current) { setData(r.data); setMeta(r.meta); }
    } catch (e) { if (mine === seq.current) setError(e instanceof Error ? e.message : "Request failed"); }
    finally { if (mine === seq.current) setLoading(false); }
  }, [path]);
  useEffect(() => { void load(); }, [load]);
  return { data, meta, loading, error, reload: load };
}
