// Integration test of the REAL Horizon gateway (stellar-sdk Horizon client) against a local server that speaks
// Horizon's HTTP/JSON shapes. Proves request building, XDR submission, response parsing and error mapping.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { Keypair, Transaction } from "@stellar/stellar-sdk";
import { resetEnvCache } from "@/server/env";
import { createHorizonGateway } from "@/server/stellar/horizon";
import { GatewayError } from "@/server/stellar/gateway";
import { verifySubscriptionPayment } from "@/server/stellar/verify";

const PASS = "Test SDF Network ; September 2015";
const investor = Keypair.random();
const treasury = Keypair.random().publicKey();
const assetIssuer = Keypair.random().publicKey();

let server: http.Server;
const chain = new Map<string, { xdr: string; successful: boolean }>();
let rejectWith: object | null = null;
let hasTrust = false;

function json(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

beforeAll(async () => {
  server = http.createServer((req, res) => {
    const url = new URL(req.url!, "http://x");
    const p = url.pathname;
    if (req.method === "POST" && p === "/transactions") {
      let data = "";
      req.on("data", c => (data += c));
      req.on("end", () => {
        if (rejectWith) return json(res, 400, rejectWith);
        const xdr = new URLSearchParams(data).get("tx")!;
        const tx = new Transaction(xdr, PASS);
        const hash = Buffer.from(tx.hash()).toString("hex");
        chain.set(hash, { xdr, successful: true });
        json(res, 200, { hash, ledger: 777, successful: true, envelope_xdr: xdr, result_xdr: "", result_meta_xdr: "", paging_token: "1" });
      });
      return;
    }
    let m = /^\/accounts\/(G[A-Z2-7]{55})$/.exec(p);
    if (m) {
      if (m[1] !== investor.publicKey()) return json(res, 404, { status: 404, title: "Resource Missing" });
      const balances: unknown[] = [{ asset_type: "native", balance: "1000.0000000" }];
      if (hasTrust) balances.push({ asset_type: "credit_alphanum12", asset_code: "RDNDEMO", asset_issuer: assetIssuer, balance: "0" });
      return json(res, 200, { id: m[1], account_id: m[1], sequence: "5000", balances, signers: [], thresholds: {}, flags: {}, data: {} });
    }
    m = /^\/transactions\/([0-9a-f]{64})\/operations$/.exec(p);
    if (m) {
      const t = chain.get(m[1]!); if (!t) return json(res, 404, {});
      const tx = new Transaction(t.xdr, PASS);
      const records = tx.operations.filter(o => o.type === "payment").map(o => o.type === "payment"
        ? { type: "payment", to: o.destination, amount: o.amount, asset_type: o.asset.isNative() ? "native" : "credit_alphanum12", asset_code: o.asset.isNative() ? undefined : o.asset.getCode(), asset_issuer: o.asset.isNative() ? undefined : o.asset.getIssuer() } : {});
      return json(res, 200, { _embedded: { records }, _links: { next: { href: "" }, prev: { href: "" }, self: { href: "" } } });
    }
    m = /^\/transactions\/([0-9a-f]{64})$/.exec(p);
    if (m) {
      const t = chain.get(m[1]!); if (!t) return json(res, 404, { status: 404, title: "Resource Missing" });
      const tx = new Transaction(t.xdr, PASS);
      return json(res, 200, { hash: m[1], successful: t.successful, ledger_attr: 777, source_account: tx.source, memo_type: "text", memo: Buffer.from(tx.memo.value as Uint8Array).toString(), _links: {} });
    }
    json(res, 404, {});
  });
  await new Promise<void>(r => server.listen(0, "127.0.0.1", r));
  process.env.STELLAR_HORIZON_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  resetEnvCache();
});
afterAll(() => { server.close(); delete process.env.STELLAR_HORIZON_URL; resetEnvCache(); });

describe("horizon gateway (real stellar-sdk client)", () => {
  const params = () => ({ investor: investor.publicKey(), treasury, paymentAsset: "native", amount: "20", memo: "rdn:abc123", receiveAsset: { code: "RDNDEMO", issuer: assetIssuer }, expiresAtSec: Math.floor(Date.now() / 1000) + 300 });

  it("builds a tx with trustline + payment + memo, using the account's live sequence", async () => {
    const gw = createHorizonGateway();
    const { xdr, trustlineAdded } = await gw.buildSubscriptionTx(params());
    const tx = new Transaction(xdr, PASS);
    expect(trustlineAdded).toBe(true);
    expect(tx.operations.map(o => o.type)).toEqual(["changeTrust", "payment"]);
    expect(tx.sequence).toBe("5001");
    expect(tx.memo.type).toBe("text");
    expect(Number(tx.timeBounds?.maxTime)).toBeGreaterThan(Date.now() / 1000);
  });

  it("skips the trustline op when the wallet already trusts the asset", async () => {
    hasTrust = true;
    const { xdr, trustlineAdded } = await createHorizonGateway().buildSubscriptionTx(params());
    hasTrust = false;
    expect(trustlineAdded).toBe(false);
    expect(new Transaction(xdr, PASS).operations.map(o => o.type)).toEqual(["payment"]);
  });

  it("explains unfunded wallets instead of crashing", async () => {
    const gw = createHorizonGateway();
    await expect(gw.buildSubscriptionTx({ ...params(), investor: Keypair.random().publicKey() })).rejects.toMatchObject({ kind: "rejected", message: expect.stringMatching(/not funded/) });
  });

  it("submits, then reads back and verifies the transaction as the network recorded it", async () => {
    const gw = createHorizonGateway();
    const { xdr } = await gw.buildSubscriptionTx(params());
    const tx = new Transaction(xdr, PASS); tx.sign(investor);
    const { hash } = await gw.submitTransaction(tx.toXDR());
    expect(await gw.getTransaction("f".repeat(64))).toBeNull(); // unknown hash -> not found, not an error
    const onChain = await gw.getTransaction(hash);
    expect(onChain).toMatchObject({ successful: true, ledger: 777, sourceAccount: investor.publicKey(), memo: "rdn:abc123" });
    expect(verifySubscriptionPayment(onChain!, { investor: investor.publicKey(), treasury, paymentAsset: "native", amount: "20", memo: "rdn:abc123" }).ok).toBe(true);
    expect(verifySubscriptionPayment(onChain!, { investor: investor.publicKey(), treasury, paymentAsset: "native", amount: "21", memo: "rdn:abc123" }).ok).toBe(false);
  });

  it("maps Stellar result codes to human errors", async () => {
    const gw = createHorizonGateway();
    const { xdr } = await gw.buildSubscriptionTx(params());
    const tx = new Transaction(xdr, PASS); tx.sign(investor);
    rejectWith = { status: 400, title: "Transaction Failed", extras: { result_codes: { transaction: "tx_failed", operations: ["op_underfunded"] } } };
    const err = await gw.submitTransaction(tx.toXDR()).catch(e => e);
    rejectWith = null;
    expect(err).toBeInstanceOf(GatewayError);
    expect(err.kind).toBe("rejected");
    expect(err.message).toMatch(/Insufficient balance/);
  });
});
