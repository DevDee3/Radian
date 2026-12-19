// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import { AssetExplorer, PortfolioWidget, RadianProvider, SubscriptionWidget, TransactionHistory, type WalletAdapter } from "../src";

afterEach(cleanup);

const asset = { id: "a1", issuer_id: "i1", issuer_name: "Acme", name: "Acme Demo Bill", symbol: "ACME", category: "Treasury", description: "d", kind: "classic",
  stellar_asset_code: "ACME", stellar_asset_issuer: "G" + "A".repeat(55), contract_address: null, network: "testnet", reference_url: null,
  min_subscription: "10", price_per_unit: "2", payment_asset: "native", distribution_status: "active", eligibility: { requireDemoKyc: true, minAmount: null, allowedRegions: [] },
  is_demo: true, anchored_on_chain: false, onchain_tx_hash: null, disclaimer: "DEMO asset on Stellar Testnet." };
const WALLET = "G" + "B".repeat(55);
const j = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

function makeApi(opts: { signFails?: boolean } = {}) {
  let polls = 0;
  const state = { submitted: false };
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const path = new URL(url, "http://x").pathname; const method = init?.method ?? "GET";
    if (path === "/api/v1/assets" && method === "GET") return j(200, { data: [asset], meta: { page: 1, limit: 50, total: 1 } });
    if (path === "/api/v1/assets/a1") return j(200, { data: asset });
    if (path === "/api/v1/issuers/i1") return j(200, { data: { id: "i1", name: "Acme", website: null, description: null, stellar_account: null, onchain_tx_hash: null } });
    if (path === "/api/v1/assets/a1/eligibility") return j(201, { data: { id: "e1", passed: true, simulated: true, notice: "SIMULATED", reasons: [], checkedAt: "" } });
    if (path === "/api/v1/subscriptions" && method === "POST") return j(201, { data: { id: "s1", assetId: "a1", amount: "20", units: "10", status: "prepared", memo: "rdn:abc", unsignedXdr: "XDR", networkPassphrase: "Test SDF Network ; September 2015", review: { trustlineAdded: true }, createdAt: "", expiresAt: "", delivery: { status: "not_started", txHash: null } } });
    if (path === "/api/v1/subscriptions/s1/submit") { state.submitted = true; return j(200, { data: { id: "s1", status: "pending", txHash: "a".repeat(64), units: "10", amount: "20", delivery: { status: "not_started", txHash: null } } }); }
    if (path === "/api/v1/subscriptions/s1") { polls++; return j(200, { data: { id: "s1", status: polls < 2 ? "pending" : "confirmed", txHash: "a".repeat(64), ledger: 4242, units: "10", amount: "20", delivery: { status: polls < 2 ? "not_started" : "delivered", txHash: polls < 2 ? null : "d".repeat(64) } } }); }
    return j(404, { error: { code: "not_found", message: "nope" } });
  });
  const wallet: WalletAdapter = {
    connect: async () => WALLET,
    signTransaction: async (xdr) => { if (opts.signFails) throw new Error("User declined"); return `signed:${xdr}`; },
  };
  return { fetchMock, wallet, state };
}

function Harness({ api, children }: { api: ReturnType<typeof makeApi>; children: React.ReactNode }) {
  // The provider takes no fetch prop; widgets use the global fetch, so we stub it for the test.
  return <RadianProvider apiKey={"rdn_pk_ab12cd34_" + "x".repeat(32)} wallet={api.wallet}>{children}</RadianProvider>;
}

describe("widgets", () => {
  it("AssetExplorer lists assets with honest DEMO and anchoring badges, and reports selection", async () => {
    const api = makeApi(); vi.stubGlobal("fetch", api.fetchMock);
    const onSelect = vi.fn();
    render(<Harness api={api}><AssetExplorer onAssetSelect={onSelect} /></Harness>);
    const card = await screen.findByRole("listitem", { name: /Acme Demo Bill/ });
    expect(screen.getByText(/DEMO · Testnet/)).toBeTruthy();
    expect(screen.getByText("Not anchored on-chain")).toBeTruthy();
    fireEvent.click(card);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "a1", symbol: "ACME", minSubscription: "10" }));
  });

  it("shows an empty state and a retryable error state", async () => {
    const empty = vi.fn(async () => j(200, { data: [], meta: { page: 1, limit: 50, total: 0 } }));
    vi.stubGlobal("fetch", empty);
    const api = makeApi();
    const { unmount } = render(<Harness api={api}><AssetExplorer /></Harness>);
    expect(await screen.findByText(/No assets are available/)).toBeTruthy();
    unmount();
    vi.stubGlobal("fetch", vi.fn(async () => j(500, { error: { code: "internal_error", message: "Server exploded" } })));
    render(<Harness api={api}><AssetExplorer /></Harness>);
    expect(await screen.findByText(/Server exploded/)).toBeTruthy();
    expect(screen.getByText("Retry")).toBeTruthy();
  });

  it("SubscriptionWidget: simulated eligibility -> review -> wallet signature -> network confirmation", async () => {
    const api = makeApi(); vi.stubGlobal("fetch", api.fetchMock);
    render(<Harness api={api}><SubscriptionWidget assetId="a1" /></Harness>);
    await screen.findByText("Subscribe to ACME");
    expect(screen.getByText(/Simulated check/)).toBeTruthy();
    fireEvent.click(screen.getByText("Connect wallet"));
    await screen.findByText(/Stellar Testnet/);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByText("Run simulated eligibility check"));
    const amount = await screen.findByLabelText(/Amount/);
    fireEvent.change(amount, { target: { value: "20" } });
    await screen.findByText(/≈ 10 ACME/);
    fireEvent.click(screen.getByText("Review subscription"));
    await screen.findByText("Authorize in wallet");
    expect(screen.getByText(/Adds a trustline/)).toBeTruthy();
    fireEvent.click(screen.getByText("Authorize in wallet"));
    // Confirmed only after the polled, network-verified status flips.
    await waitFor(() => expect(screen.getByText(/Verified on the network \(ledger 4242\)/)).toBeTruthy(), { timeout: 12000 });
    await waitFor(() => expect(screen.getByText(/10 ACME delivered to your wallet/)).toBeTruthy());
    expect(api.state.submitted).toBe(true);
  }, 20000);

  it("a declined wallet signature returns to review and never submits", async () => {
    const api = makeApi({ signFails: true }); vi.stubGlobal("fetch", api.fetchMock);
    render(<Harness api={api}><SubscriptionWidget assetId="a1" /></Harness>);
    await screen.findByText("Subscribe to ACME");
    fireEvent.click(screen.getByText("Connect wallet")); await screen.findByText(/Stellar Testnet/);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByText("Run simulated eligibility check"));
    fireEvent.change(await screen.findByLabelText(/Amount/), { target: { value: "20" } });
    fireEvent.click(await screen.findByText("Review subscription"));
    fireEvent.click(await screen.findByText("Authorize in wallet"));
    expect(await screen.findByText(/Wallet did not sign/)).toBeTruthy();
    expect(screen.getByText("Authorize in wallet")).toBeTruthy(); // can retry
    expect(api.state.submitted).toBe(false);
  });

  it("Portfolio and TransactionHistory ask for a wallet first", async () => {
    const api = makeApi(); vi.stubGlobal("fetch", api.fetchMock);
    render(<Harness api={api}><PortfolioWidget /><TransactionHistory /></Harness>);
    expect(screen.getByText("Connect your Stellar Testnet wallet to see your holdings.")).toBeTruthy();
    expect(screen.getByText("Connect your wallet to see transactions.")).toBeTruthy();
  });
});
