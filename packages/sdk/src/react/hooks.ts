import { useCallback, useEffect, useRef, useState } from "react";
import { isTerminal } from "../client";
import { RadianError, WalletRejectedError } from "../errors";
import type { Asset, EligibilityResult, Holding, Page, Redemption, Subscription } from "../types";
import { useRadian } from "./context";

const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

function useAsync<T>(fn: () => Promise<T>, deps: unknown[], enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) { setLoading(false); return; }
    let live = true; setLoading(true); setError(null);
    fn().then(d => { if (live) setData(d); }).catch(e => { if (live) setError(msg(e)); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, enabled]);
  return { data, loading, error, refetch: useCallback(() => setTick(t => t + 1), []) };
}

export function useAssets(opts: { category?: string; issuerId?: string } = {}) {
  const { client } = useRadian();
  const r = useAsync<Page<Asset>>(() => client.listAssets(opts), [client, opts.category, opts.issuerId]);
  return { assets: r.data?.data ?? [], total: r.data?.meta.total ?? 0, loading: r.loading, error: r.error, refetch: r.refetch };
}

export function useAsset(id: string | undefined) {
  const { client } = useRadian();
  const r = useAsync<Asset>(() => client.getAsset(id!), [client, id], Boolean(id));
  return { asset: r.data, loading: r.loading, error: r.error, refetch: r.refetch };
}

/** Holdings are private to the wallet: the first call asks the wallet to sign a free, non-transactional challenge. */
export function usePortfolio() {
  const { client, address, ensureWalletProof } = useRadian();
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const a = await ensureWalletProof();
      const [h, r] = await Promise.all([client.getPortfolio(a), client.listRedemptions()]);
      setHoldings(h); setRedemptions(r);
    } catch (e) {
      // A brand-new wallet has no investor record yet: that is an empty portfolio, not an error.
      if (e instanceof RadianError && e.status === 404) { setHoldings([]); setRedemptions([]); }
      else setError(msg(e));
    } finally { setLoading(false); }
  }, [client, ensureWalletProof]);
  useEffect(() => { if (!address) { setHoldings([]); setRedemptions([]); } }, [address]);
  const redeem = useCallback(async (assetId: string, units: string) => {
    if (!address) throw new Error("Connect a wallet first");
    const r = await client.requestRedemption({ assetId, wallet: address, units });
    await load();
    return r;
  }, [client, address, load]);
  return { address, holdings, redemptions, loading, error, load, redeem };
}

export function useTransactions() {
  const { client, address, ensureWalletProof } = useRadian();
  const [items, setItems] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { const a = await ensureWalletProof(); setItems((await client.listTransactions(a)).data); }
    catch (e) { if (e instanceof RadianError && e.status === 404) setItems([]); else setError(msg(e)); }
    finally { setLoading(false); }
  }, [client, ensureWalletProof]);
  useEffect(() => { if (!address) setItems([]); }, [address]);
  return { address, items, loading, error, load };
}

export type SubscriptionPhase = "idle" | "checking" | "preparing" | "review" | "awaiting_signature" | "submitting" | "pending" | "confirmed" | "failed";

export interface SubscriptionState {
  phase: SubscriptionPhase;
  eligibility: EligibilityResult | null;
  subscription: Subscription | null;
  error: string | null;
}

const newKey = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);

/**
 * Drives the full subscription flow. "confirmed" is only ever set from the status Radian verified on Stellar,
 * never from a transaction hash the wallet returned.
 */
export function useSubscription(assetId: string) {
  const radian = useRadian();
  const { client } = radian;
  const [state, setState] = useState<SubscriptionState>({ phase: "idle", eligibility: null, subscription: null, error: null });
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const set = useCallback((p: Partial<SubscriptionState>) => { if (alive.current) setState(s => ({ ...s, ...p })); }, []);

  const checkEligibility = useCallback(async (input: { region?: string; acknowledgedDemo: boolean }) => {
    const wallet = radian.address ?? (await radian.connect());
    if (!wallet) return;
    set({ phase: "checking", error: null });
    try {
      const eligibility = await client.checkEligibility(assetId, { wallet, ...input });
      set({ eligibility, phase: "idle", error: eligibility.passed ? null : eligibility.reasons.join(" ") });
    } catch (e) { set({ phase: "idle", error: msg(e) }); }
  }, [client, assetId, radian, set]);

  const prepare = useCallback(async (amount: string) => {
    const wallet = radian.address ?? (await radian.connect());
    if (!wallet) return;
    set({ phase: "preparing", error: null });
    try {
      const subscription = await client.prepareSubscription({ assetId, wallet, amount }, newKey());
      set({ subscription, phase: subscription.status === "prepared" ? "review" : "pending" });
    } catch (e) {
      if (e instanceof RadianError && e.isEligibilityRequired) set({ phase: "idle", eligibility: null, error: "Complete the eligibility check first." });
      else set({ phase: "idle", error: msg(e) });
    }
  }, [client, assetId, radian, set]);

  const authorize = useCallback(async () => {
    const sub = state.subscription;
    if (!sub?.unsignedXdr || !sub.networkPassphrase) return;
    set({ phase: "awaiting_signature", error: null });
    let signed: string;
    try { signed = await radian.signTransaction(sub.unsignedXdr, sub.networkPassphrase); }
    catch (e) {
      // Declined or failed in the wallet: nothing was sent to the network. Stay on review so the user can retry.
      set({ phase: "review", error: e instanceof WalletRejectedError ? `Wallet did not sign: ${e.message}` : msg(e) });
      return;
    }
    set({ phase: "submitting" });
    try {
      const submitted = await client.submitSubscription(sub.id, signed);
      set({ subscription: submitted, phase: isTerminal(submitted) ? (submitted.status === "confirmed" ? "confirmed" : "failed") : "pending" });
      const final = await client.waitForSubscription(sub.id, { onUpdate: s => set({ subscription: s }) });
      set({ subscription: final, phase: final.status === "confirmed" ? "confirmed" : isTerminal(final) ? "failed" : "pending", error: final.status === "confirmed" ? null : final.failureReason });
    } catch (e) { set({ phase: "failed", error: msg(e) }); }
  }, [client, radian, state.subscription, set]);

  const reset = useCallback(() => set({ phase: "idle", subscription: null, error: null }), [set]);
  return { ...state, address: radian.address, connect: radian.connect, checkEligibility, prepare, authorize, reset };
}
