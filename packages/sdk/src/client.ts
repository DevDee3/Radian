import { RadianError } from "./errors";
import type {
  Asset, EligibilityResult, Holding, Issuer, Network, Page, Redemption, Subscription, WalletAdapter,
} from "./types";

export interface RadianClientOptions {
  /** Publishable key (rdn_pk_...) for browsers. Never put a secret key (rdn_sk_...) in client code. */
  apiKey: string;
  network?: Network;
  /** Defaults to https://api.radian.example in docs; set to your Radian deployment URL. */
  baseUrl?: string;
  fetch?: typeof fetch;
}

type Json = Record<string, any>;

const camel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

const TERMINAL = new Set(["confirmed", "failed", "expired"]);
export const isTerminal = (s: Subscription) => TERMINAL.has(s.status);

function mapAsset(a: Json): Asset {
  const out: Json = {};
  for (const [k, v] of Object.entries(a)) out[camel(k)] = v;
  out.anchoredOnChain = Boolean(a.anchored_on_chain);
  return out as Asset;
}
const mapIssuer = (i: Json): Issuer => ({
  id: i.id, name: i.name, website: i.website, description: i.description, stellarAccount: i.stellar_account, onchainTxHash: i.onchain_tx_hash,
});
const mapHolding = (h: Json): Holding => ({
  assetId: h.asset_id, symbol: h.symbol, name: h.name, isDemo: h.is_demo, units: h.units, invested: h.invested, paymentAsset: h.payment_asset,
  deliveredUnits: h.delivered_units, redemptionRequested: h.redemption_requested, redemptionApproved: h.redemption_approved,
});

export class RadianClient {
  readonly network: Network;
  private readonly baseUrl: string;
  private readonly f: typeof fetch;
  private investorToken: { wallet: string; token: string; exp: number } | null = null;

  constructor(private readonly opts: RadianClientOptions) {
    if (!opts.apiKey) throw new Error("RadianClient: apiKey is required");
    if (opts.apiKey.startsWith("rdn_sk_")) {
      throw new Error("RadianClient: secret API keys (rdn_sk_...) must never be used in client code. Use your publishable key (rdn_pk_...).");
    }
    this.network = opts.network ?? "testnet";
    this.baseUrl = (opts.baseUrl ?? "").replace(/\/$/, "");
    this.f = opts.fetch ?? ((...a) => fetch(...a));
  }

  private async request<T = Json>(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string>; investor?: boolean } = {}): Promise<T> {
    const headers: Record<string, string> = { authorization: `Bearer ${this.opts.apiKey}`, ...(init.headers ?? {}) };
    if (init.body !== undefined) headers["content-type"] = "application/json";
    if (init.investor) {
      const t = this.currentToken();
      if (!t) throw new RadianError("wallet_proof_required", "Verify your wallet first", 401);
      headers["x-radian-investor"] = t;
    }
    let res: Response;
    try {
      res = await this.f(`${this.baseUrl}${path}`, { method: init.method ?? "GET", headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) });
    } catch (e) {
      throw new RadianError("network_error", e instanceof Error ? e.message : "Network request failed", 0);
    }
    const json = (await res.json().catch(() => null)) as Json | null;
    if (!res.ok) {
      const err = json?.error ?? {};
      throw new RadianError(err.code ?? "http_error", err.message ?? `Request failed (${res.status})`, res.status, err.details, err.requestId);
    }
    return json as T;
  }

  // ---- discovery ----
  async listAssets(opts: { category?: string; issuerId?: string; page?: number; limit?: number } = {}): Promise<Page<Asset>> {
    const q = new URLSearchParams();
    if (opts.category) q.set("category", opts.category);
    if (opts.issuerId) q.set("issuerId", opts.issuerId);
    q.set("page", String(opts.page ?? 1)); q.set("limit", String(opts.limit ?? 50));
    const r = await this.request<{ data: Json[]; meta: Page<Asset>["meta"] }>(`/api/v1/assets?${q}`);
    return { data: r.data.map(mapAsset), meta: r.meta };
  }
  async getAsset(id: string): Promise<Asset> { return mapAsset((await this.request<{ data: Json }>(`/api/v1/assets/${encodeURIComponent(id)}`)).data); }
  async getIssuer(id: string): Promise<Issuer> { return mapIssuer((await this.request<{ data: Json }>(`/api/v1/issuers/${encodeURIComponent(id)}`)).data); }

  // ---- subscriptions ----
  async checkEligibility(assetId: string, input: { wallet: string; region?: string; acknowledgedDemo: boolean }): Promise<EligibilityResult> {
    return (await this.request<{ data: EligibilityResult }>(`/api/v1/assets/${encodeURIComponent(assetId)}/eligibility`, { method: "POST", body: input })).data;
  }
  async prepareSubscription(input: { assetId: string; wallet: string; amount: string }, idempotencyKey?: string): Promise<Subscription> {
    return (await this.request<{ data: Subscription }>("/api/v1/subscriptions", { method: "POST", body: input, headers: idempotencyKey ? { "idempotency-key": idempotencyKey } : {} })).data;
  }
  async submitSubscription(id: string, signedXdr: string): Promise<Subscription> {
    return (await this.request<{ data: Subscription }>(`/api/v1/subscriptions/${id}/submit`, { method: "POST", body: { signedXdr } })).data;
  }
  async getSubscription(id: string): Promise<Subscription> {
    return (await this.request<{ data: Subscription }>(`/api/v1/subscriptions/${id}`)).data;
  }
  /** Polls until the network-verified status is terminal. Never resolves "confirmed" from a client-side hash. */
  async waitForSubscription(id: string, opts: { intervalMs?: number; timeoutMs?: number; onUpdate?: (s: Subscription) => void; signal?: AbortSignal } = {}): Promise<Subscription> {
    const interval = opts.intervalMs ?? 2500; const deadline = Date.now() + (opts.timeoutMs ?? 240_000);
    for (;;) {
      const s = await this.getSubscription(id);
      opts.onUpdate?.(s);
      if (isTerminal(s)) return s;
      if (opts.signal?.aborted) return s;
      if (Date.now() > deadline) return s;
      await new Promise(r => setTimeout(r, interval));
    }
  }

  // ---- wallet proof (SEP-10 style, no server round trip of secrets) ----
  private currentToken(): string | null {
    const t = this.investorToken;
    return t && t.exp * 1000 > Date.now() + 5000 ? t.token : null;
  }
  hasWalletProof(wallet: string) { return Boolean(this.currentToken()) && this.investorToken?.wallet === wallet; }
  clearWalletProof() { this.investorToken = null; }
  async proveWallet(wallet: string, adapter: Pick<WalletAdapter, "signTransaction">): Promise<void> {
    if (this.hasWalletProof(wallet)) return;
    const ch = (await this.request<{ data: { xdr: string; networkPassphrase: string } }>("/api/v1/investors/auth/challenge", { method: "POST", body: { wallet } })).data;
    const signedXdr = await adapter.signTransaction(ch.xdr, { networkPassphrase: ch.networkPassphrase, address: wallet });
    const v = (await this.request<{ data: { token: string; expiresInSeconds: number } }>("/api/v1/investors/auth/verify", { method: "POST", body: { wallet, signedXdr } })).data;
    this.investorToken = { wallet, token: v.token, exp: Math.floor(Date.now() / 1000) + v.expiresInSeconds };
  }

  // ---- investor data (needs proveWallet first) ----
  async getPortfolio(wallet: string): Promise<Holding[]> {
    const r = await this.request<{ data: { holdings: Json[] } }>(`/api/v1/investors/${wallet}/portfolio`, { investor: true });
    return r.data.holdings.map(mapHolding);
  }
  async listTransactions(wallet: string, opts: { page?: number; limit?: number } = {}): Promise<Page<Subscription>> {
    return this.request<Page<Subscription>>(`/api/v1/investors/${wallet}/transactions?page=${opts.page ?? 1}&limit=${opts.limit ?? 20}`, { investor: true });
  }
  async requestRedemption(input: { assetId: string; wallet: string; units: string }): Promise<Redemption> {
    return (await this.request<{ data: Redemption }>("/api/v1/redemptions", { method: "POST", body: input, investor: true })).data;
  }
  async listRedemptions(): Promise<Redemption[]> {
    return (await this.request<Page<Redemption>>("/api/v1/redemptions", { investor: true })).data;
  }
}
