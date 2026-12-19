// In-memory stand-in for the Stellar network, used ONLY by tests. It builds REAL transaction XDR offline and
// derives "on-chain" records by parsing that XDR, so verification logic is exercised against real encodings.
import { Account, Asset, BASE_FEE, Memo, Operation, Transaction, TransactionBuilder } from "@stellar/stellar-sdk";
import { GatewayError, type ChainTx, type StellarGateway } from "@/server/stellar/gateway";

const PASS = "Test SDF Network ; September 2015";

export class FakeGateway implements StellarGateway {
  submitted = new Map<string, Transaction>();
  confirmed = new Set<string>();
  failed = new Set<string>();
  rejectNextSubmit: string | null = null;
  networkDown = false;
  delivered: { to: string; units: string }[] = [];
  anchored: string[] = [];
  recorded: string[] = [];
  features = { delivery: true, registry: true, distribution: true };
  submitCalls = 0;

  isConfigured(f: "delivery" | "registry" | "distribution") { return this.features[f]; }

  async buildSubscriptionTx(p: Parameters<StellarGateway["buildSubscriptionTx"]>[0]) {
    if (this.networkDown) throw new GatewayError("network", "down");
    const b = new TransactionBuilder(new Account(p.investor, "100"), { fee: BASE_FEE, networkPassphrase: PASS, timebounds: { minTime: 0, maxTime: p.expiresAtSec } });
    if (p.receiveAsset) b.addOperation(Operation.changeTrust({ asset: new Asset(p.receiveAsset.code, p.receiveAsset.issuer) }));
    const [code, issuer] = p.paymentAsset === "native" ? [] : p.paymentAsset.split(":");
    b.addOperation(Operation.payment({ destination: p.treasury, asset: code ? new Asset(code, issuer!) : Asset.native(), amount: p.amount }));
    b.addMemo(Memo.text(p.memo));
    return { xdr: b.build().toXDR(), trustlineAdded: Boolean(p.receiveAsset) };
  }

  async submitTransaction(xdr: string) {
    this.submitCalls++;
    if (this.networkDown) throw new GatewayError("network", "down");
    if (this.rejectNextSubmit) { const m = this.rejectNextSubmit; this.rejectNextSubmit = null; throw new GatewayError("rejected", m); }
    const tx = new Transaction(xdr, PASS);
    const hash = Buffer.from(tx.hash()).toString("hex");
    this.submitted.set(hash, tx);
    return { hash };
  }

  /** Test control: the network includes the tx in a ledger. */
  confirm(hash: string) { this.confirmed.add(hash); }
  fail(hash: string) { this.failed.add(hash); }

  async getTransaction(hash: string): Promise<ChainTx | null> {
    if (this.networkDown) throw new GatewayError("network", "down");
    const tx = this.submitted.get(hash);
    if (!tx || (!this.confirmed.has(hash) && !this.failed.has(hash))) return null;
    return {
      hash, successful: this.confirmed.has(hash), ledger: 4242, sourceAccount: tx.source,
      memo: tx.memo.type === "text" && tx.memo.value ? Buffer.from(tx.memo.value as Uint8Array | string).toString("utf8") : undefined,
      operations: tx.operations.map(o => o.type === "payment"
        ? { type: "payment", to: o.destination, amount: o.amount, assetType: o.asset.isNative() ? "native" : "credit_alphanum4", assetCode: o.asset.isNative() ? undefined : o.asset.getCode(), assetIssuer: o.asset.isNative() ? undefined : o.asset.getIssuer() }
        : { type: o.type }),
    };
  }

  async deliverAsset(p: { to: string; units: string }) { this.delivered.push(p); return { hash: "d".repeat(64) }; }
  async registerIssuerOnChain() { return { txHash: "a".repeat(64) }; }
  async registerAssetOnChain(p: { assetId: string }) { this.anchored.push(p.assetId); return { txHash: "b".repeat(64) }; }
  async recordSubscriptionOnChain(p: { subscriptionId: string }) { this.recorded.push(p.subscriptionId); return { txHash: "c".repeat(64) }; }
}
