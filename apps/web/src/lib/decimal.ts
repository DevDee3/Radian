// Fixed-point money math at Stellar's 7-decimal precision using bigint stroops. Never floats.
const SCALE = 10_000_000n;
const RE = /^\d+(\.\d{1,7})?$/;

export function isDecimal(s: string): boolean { return RE.test(s); }

export function toStroops(s: string): bigint {
  if (!RE.test(s)) throw new Error(`Invalid decimal amount: ${s}`);
  const [i = "0", f = ""] = s.split(".");
  return BigInt(i) * SCALE + BigInt(f.padEnd(7, "0"));
}

export function fromStroops(v: bigint): string {
  const neg = v < 0n; const a = neg ? -v : v;
  const i = a / SCALE; const f = (a % SCALE).toString().padStart(7, "0").replace(/0+$/, "");
  return `${neg ? "-" : ""}${i}${f ? "." + f : ""}`;
}

/** units = amount / price, rounded DOWN to 7dp (never over-issue). */
export function unitsFor(amount: string, pricePerUnit: string): string {
  const a = toStroops(amount); const p = toStroops(pricePerUnit);
  if (p === 0n) throw new Error("price must be positive");
  return fromStroops((a * SCALE) / p);
}

export const cmp = (a: string, b: string) => { const x = toStroops(a), y = toStroops(b); return x < y ? -1 : x > y ? 1 : 0; };
export const add = (a: string, b: string) => fromStroops(toStroops(a) + toStroops(b));
export const sub = (a: string, b: string) => fromStroops(toStroops(a) - toStroops(b));

/** Normalise Postgres numeric text ("10.0000000") to the shortest canonical form ("10"). */
export const norm = (s: string) => fromStroops(toStroops(s));
