import { describe, it, expect, vi } from "vitest";
import { RadianClient, RadianError } from "../src";

const asset = { id: "a1", issuer_id: "i1", issuer_name: "Acme", name: "Bill", symbol: "BILL", category: "Treasury", description: "", kind: "classic",
  stellar_asset_code: "BILL", stellar_asset_issuer: "G" + "A".repeat(55), contract_address: null, network: "testnet", reference_url: null,
  min_subscription: "10", price_per_unit: "1", payment_asset: "native", distribution_status: "active", eligibility: { requireDemoKyc: true, minAmount: null, allowedRegions: [] },
  is_demo: true, anchored_on_chain: false, onchain_tx_hash: null, disclaimer: "DEMO" };

const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("RadianClient", () => {
  it("refuses secret keys in client code", () => {
    expect(() => new RadianClient({ apiKey: "rdn_sk_ab12cd34_" + "x".repeat(32) })).toThrow(/secret/i);
    expect(() => new RadianClient({ apiKey: "" })).toThrow();
  });

  it("sends the key, maps snake_case to camelCase and paginates", async () => {
    const f = vi.fn(async () => res(200, { data: [asset], meta: { page: 1, limit: 50, total: 1 } }));
    const c = new RadianClient({ apiKey: "rdn_pk_ab12cd34_" + "x".repeat(32), baseUrl: "https://radian.test/", fetch: f as never });
    const page = await c.listAssets({ category: "Treasury" });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://radian.test/api/v1/assets?category=Treasury&page=1&limit=50");
    expect((init.headers as Record<string, string>).authorization).toMatch(/^Bearer rdn_pk_/);
    expect(page.data[0]).toMatchObject({ minSubscription: "10", isDemo: true, anchoredOnChain: false, issuerName: "Acme", stellarAssetCode: "BILL" });
  });

  it("turns API errors into typed RadianError, including eligibility_required", async () => {
    const f = vi.fn(async () => res(403, { error: { code: "forbidden", message: "Eligibility check required", details: { code: "eligibility_required" }, requestId: "r1" } }));
    const c = new RadianClient({ apiKey: "rdn_pk_ab12cd34_" + "x".repeat(32), fetch: f as never });
    const e = await c.prepareSubscription({ assetId: "a", wallet: "G", amount: "1" }).catch(x => x);
    expect(e).toBeInstanceOf(RadianError);
    expect(e).toMatchObject({ status: 403, code: "forbidden", requestId: "r1" });
    expect(e.isEligibilityRequired).toBe(true);
  });

  it("wraps network failures", async () => {
    const c = new RadianClient({ apiKey: "rdn_pk_ab12cd34_" + "x".repeat(32), fetch: (async () => { throw new Error("offline"); }) as never });
    await expect(c.listAssets()).rejects.toMatchObject({ code: "network_error" });
  });

  it("requires wallet proof before private reads, then sends the investor token", async () => {
    const calls: { url: string; headers: Record<string, string> }[] = [];
    const f = vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, headers: init.headers as Record<string, string> });
      if (url.endsWith("/auth/challenge")) return res(200, { data: { xdr: "CHALLENGE", networkPassphrase: "P" } });
      if (url.endsWith("/auth/verify")) return res(200, { data: { token: "tok", expiresInSeconds: 3600 } });
      return res(200, { data: { holdings: [{ asset_id: "a1", symbol: "BILL", name: "Bill", is_demo: true, units: "5", invested: "5", payment_asset: "native", delivered_units: "5", redemption_requested: "0", redemption_approved: "0" }] } });
    });
    const c = new RadianClient({ apiKey: "rdn_pk_ab12cd34_" + "x".repeat(32), fetch: f as never });
    await expect(c.getPortfolio("GWALLET")).rejects.toMatchObject({ code: "wallet_proof_required" });
    const sign = vi.fn(async () => "SIGNED");
    await c.proveWallet("GWALLET", { signTransaction: sign });
    await c.proveWallet("GWALLET", { signTransaction: sign }); // cached: no second signature
    expect(sign).toHaveBeenCalledTimes(1);
    const h = await c.getPortfolio("GWALLET");
    expect(h[0]).toMatchObject({ assetId: "a1", units: "5", isDemo: true });
    expect(calls.at(-1)!.headers["x-radian-investor"]).toBe("tok");
  });

  it("waitForSubscription polls to a terminal, network-verified status", async () => {
    const seq = ["pending", "pending", "confirmed"];
    const f = vi.fn(async () => res(200, { data: { id: "s1", status: seq.shift() ?? "confirmed" } }));
    const c = new RadianClient({ apiKey: "rdn_pk_ab12cd34_" + "x".repeat(32), fetch: f as never });
    const seen: string[] = [];
    const final = await c.waitForSubscription("s1", { intervalMs: 1, onUpdate: s => seen.push(s.status) });
    expect(final.status).toBe("confirmed");
    expect(seen).toEqual(["pending", "pending", "confirmed"]);
  });
});
