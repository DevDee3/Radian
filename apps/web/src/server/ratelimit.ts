// In-memory token bucket. Correct for a single server instance; for horizontal
// scaling replace the Map with Redis/Upstash (same interface).
type Bucket = { tokens: number; updated: number };
const buckets = new Map<string, Bucket>();

export interface LimitResult { ok: boolean; remaining: number; retryAfterSec: number; limit: number }

export function rateLimit(key: string, limitPerMinute: number, now = Date.now()): LimitResult {
  const ratePerMs = limitPerMinute / 60_000;
  const b = buckets.get(key) ?? { tokens: limitPerMinute, updated: now };
  b.tokens = Math.min(limitPerMinute, b.tokens + (now - b.updated) * ratePerMs);
  b.updated = now;
  let ok = false;
  if (b.tokens >= 1) { b.tokens -= 1; ok = true; }
  buckets.set(key, b);
  if (buckets.size > 10_000) for (const [k, v] of buckets) if (now - v.updated > 120_000) buckets.delete(k);
  return { ok, remaining: Math.floor(b.tokens), retryAfterSec: ok ? 0 : Math.ceil((1 - b.tokens) / ratePerMs / 1000), limit: limitPerMinute };
}
export function resetRateLimits() { buckets.clear(); }
