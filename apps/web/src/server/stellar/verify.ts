import { cmp } from "@/lib/decimal";
import type { ChainTx } from "./gateway";

export interface ExpectedPayment {
  investor: string;
  treasury: string;
  paymentAsset: string; // 'native' | 'CODE:ISSUER'
  amount: string;
  memo: string;
}

export type Verdict = { ok: true } | { ok: false; reason: string };

/**
 * A transaction counts as a valid subscription payment ONLY if the network says it succeeded
 * AND it was sent by the investor AND it contains a payment of the right asset, to the treasury,
 * for at least the expected amount, carrying the subscription memo. A hash alone proves nothing.
 */
export function verifySubscriptionPayment(tx: ChainTx, exp: ExpectedPayment): Verdict {
  if (!tx.successful) return { ok: false, reason: "Transaction failed on the Stellar network" };
  if (tx.sourceAccount !== exp.investor) return { ok: false, reason: "Transaction source is not the subscribing wallet" };
  if (tx.memo !== exp.memo) return { ok: false, reason: "Transaction memo does not match the subscription" };
  const [code, issuer] = exp.paymentAsset === "native" ? [undefined, undefined] : exp.paymentAsset.split(":");
  const match = tx.operations.some(op => {
    if (op.type !== "payment" || op.to !== exp.treasury || !op.amount) return false;
    const assetOk = exp.paymentAsset === "native" ? op.assetType === "native" : op.assetCode === code && op.assetIssuer === issuer;
    return assetOk && cmp(op.amount, exp.amount) >= 0;
  });
  return match ? { ok: true } : { ok: false, reason: "No matching payment to the treasury found in the transaction" };
}
