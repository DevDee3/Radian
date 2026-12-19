import { Asset, BASE_FEE, Horizon, Keypair, Memo, Operation, Transaction, TransactionBuilder, NotFoundError } from "@stellar/stellar-sdk";
import { env } from "../env";
import { toStroops } from "@/lib/decimal";
import { GatewayError, type ChainOperation, type ChainTx, type StellarGateway, type SubscriptionTxParams } from "./gateway";
import { hexBytes, invokeContract, scAddress, scBytes, scI128, scString, scU32, uuidBytes } from "./contract";

export function parseAsset(spec: string): Asset {
  if (spec === "native") return Asset.native();
  const [code, issuer] = spec.split(":");
  if (!code || !issuer) throw new GatewayError("config", `Invalid asset spec: ${spec}`);
  return new Asset(code, issuer);
}

function resultCodes(e: unknown): unknown {
  return (e as { response?: { data?: { extras?: { result_codes?: unknown } } } })?.response?.data?.extras?.result_codes;
}

function classify(e: unknown): GatewayError {
  if (e instanceof GatewayError) return e;
  const codes = resultCodes(e);
  if (codes) {
    const flat = JSON.stringify(codes);
    const msg = flat.includes("op_underfunded") || flat.includes("tx_insufficient_balance") ? "Insufficient balance to complete this subscription"
      : flat.includes("tx_bad_seq") ? "Wallet sequence changed; prepare the subscription again"
      : flat.includes("op_no_trust") ? "Missing trustline for the asset"
      : flat.includes("tx_too_late") ? "The transaction window expired; prepare a new subscription"
      : `Stellar rejected the transaction: ${flat}`;
    return new GatewayError("rejected", msg, codes);
  }
  return new GatewayError("network", e instanceof Error ? e.message : "Stellar network error");
}

export function createHorizonGateway(): StellarGateway {
  const e = env();
  const horizon = new Horizon.Server(e.STELLAR_HORIZON_URL, { allowHttp: /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(e.STELLAR_HORIZON_URL) });
  const pass = e.STELLAR_NETWORK_PASSPHRASE;

  return {
    isConfigured(feature) {
      if (feature === "delivery") return Boolean(e.RADIAN_DEMO_DISTRIBUTOR_SECRET);
      if (feature === "registry") return Boolean(e.RADIAN_REGISTRY_CONTRACT_ID && e.RADIAN_CONTRACT_ADMIN_SECRET);
      return Boolean(e.RADIAN_DISTRIBUTION_CONTRACT_ID && e.RADIAN_CONTRACT_ADMIN_SECRET);
    },

    async buildSubscriptionTx(p: SubscriptionTxParams) {
      try {
        const account = await horizon.loadAccount(p.investor);
        const builder = new TransactionBuilder(account, {
          fee: BASE_FEE, networkPassphrase: pass, timebounds: { minTime: 0, maxTime: p.expiresAtSec },
        });
        let trustlineAdded = false;
        if (p.receiveAsset) {
          const { code, issuer } = p.receiveAsset;
          const has = account.balances.some(b => "asset_code" in b && b.asset_code === code && b.asset_issuer === issuer);
          if (!has) { builder.addOperation(Operation.changeTrust({ asset: new Asset(code, issuer) })); trustlineAdded = true; }
        }
        builder.addOperation(Operation.payment({ destination: p.treasury, asset: parseAsset(p.paymentAsset), amount: p.amount }));
        builder.addMemo(Memo.text(p.memo));
        return { xdr: builder.build().toXDR(), trustlineAdded };
      } catch (err) {
        if (err instanceof NotFoundError) throw new GatewayError("rejected", "This wallet is not funded on Stellar Testnet yet. Fund it with the Stellar Lab friendbot first.");
        throw classify(err);
      }
    },

    async submitTransaction(signedXdr: string) {
      try {
        const res = await horizon.submitTransaction(new Transaction(signedXdr, pass));
        return { hash: res.hash };
      } catch (err) { throw classify(err); }
    },

    async getTransaction(hash: string): Promise<ChainTx | null> {
      try {
        const rec = await horizon.transactions().transaction(hash).call();
        const ops = await horizon.operations().forTransaction(hash).limit(200).call();
        const operations: ChainOperation[] = ops.records.map((o) => {
          const r = o as unknown as Record<string, string | undefined>;
          return { type: String(r.type), to: r.to, amount: r.amount, assetType: r.asset_type, assetCode: r.asset_code, assetIssuer: r.asset_issuer };
        });
        return {
          hash: rec.hash, successful: rec.successful, ledger: Number((rec as unknown as { ledger_attr: number }).ledger_attr),
          sourceAccount: rec.source_account, memo: rec.memo_type === "text" ? (rec.memo as string) : undefined, operations,
        };
      } catch (err) {
        if (err instanceof NotFoundError) return null;
        throw classify(err);
      }
    },

    async deliverAsset({ code, issuer, to, units, memo }) {
      if (!e.RADIAN_DEMO_DISTRIBUTOR_SECRET) throw new GatewayError("config", "Demo distributor is not configured");
      try {
        const kp = Keypair.fromSecret(e.RADIAN_DEMO_DISTRIBUTOR_SECRET);
        const account = await horizon.loadAccount(kp.publicKey());
        const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: pass })
          .addOperation(Operation.payment({ destination: to, asset: new Asset(code, issuer), amount: units }))
          .addMemo(Memo.text(memo)).setTimeout(60).build();
        tx.sign(kp);
        return { hash: (await horizon.submitTransaction(tx)).hash };
      } catch (err) { throw classify(err); }
    },

    async registerIssuerOnChain({ issuerId, owner, metadataHash }) {
      const txHash = await invokeContract(e.RADIAN_REGISTRY_CONTRACT_ID!, "register_issuer", [scBytes(uuidBytes(issuerId)), scAddress(owner), scBytes(hexBytes(metadataHash))]);
      return { txHash };
    },

    async registerAssetOnChain({ assetId, issuerId, metadataHash, reference }) {
      const id = e.RADIAN_REGISTRY_CONTRACT_ID!;
      // Idempotent on the contract side: re-registering the same asset id updates its metadata hash.
      const txHash = await invokeContract(id, "register_asset", [scBytes(uuidBytes(assetId)), scBytes(uuidBytes(issuerId)), scString(reference), scBytes(hexBytes(metadataHash))]);
      return { txHash };
    },

    async recordSubscriptionOnChain({ subscriptionId, assetId, investor, amount, paymentTxHash }) {
      const id = e.RADIAN_DISTRIBUTION_CONTRACT_ID!;
      const txHash = await invokeContract(id, "record_subscription", [
        scBytes(uuidBytes(subscriptionId)), scBytes(uuidBytes(assetId)), scAddress(investor), scI128(toStroops(amount)), scBytes(hexBytes(paymentTxHash)),
      ]);
      return { txHash };
    },
  };
}
void scU32;
