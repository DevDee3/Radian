import { z } from "zod";
import { Transaction } from "@stellar/stellar-sdk";
import { one, query } from "../db";
import { ApiError, forbidden, notFound } from "../errors";
import { env } from "../env";
import { gateway, GatewayError } from "../stellar/gateway";
import { verifySubscriptionPayment } from "../stellar/verify";
import { unitsFor, norm } from "@/lib/decimal";
import { getAsset, type AssetRow } from "./assets";
import { assertMinAmount, hasFreshEligibility, upsertInvestor } from "./investors";
import { stellarAccount } from "./issuers";

export const prepareInput = z.object({
  assetId: z.uuid(),
  wallet: stellarAccount,
  amount: z.string().regex(/^\d+(\.\d{1,7})?$/, "Use a decimal with up to 7 places"),
});
export const submitInput = z.object({ signedXdr: z.string().min(20) });

const TX_WINDOW_SEC = 300;
const EXPIRY_GRACE_SEC = 90;

export interface SubRow {
  id: string; asset_id: string; application_id: string; investor_id: string; amount: string; units: string; status: string; memo: string;
  unsigned_xdr: string | null; tx_hash: string | null; ledger: string | null; failure_reason: string | null; idempotency_key: string | null;
  expires_at: string; verified_at: string | null; delivery_status: string; delivery_tx_hash: string | null; onchain_record_tx: string | null;
  created_at: string; updated_at: string;
}

const memoFor = (id: string) => `rdn:${id.replace(/-/g, "").slice(0, 12)}`;

export async function prepareSubscription(appId: string, input: z.infer<typeof prepareInput>, idempotencyKey?: string) {
  if (idempotencyKey) {
    const existing = await one<SubRow>("select * from subscriptions where application_id = $1 and idempotency_key = $2", [appId, idempotencyKey]);
    if (existing) return presentSub(existing);
  }
  const asset = await getAsset(input.assetId, { onlyActive: true });
  if (asset.distribution_status !== "active") throw new ApiError("conflict", "Asset is not open for distribution");
  assertMinAmount(asset as AssetRow, input.amount);
  const investor = await upsertInvestor(input.wallet);
  if (!(await hasFreshEligibility(investor.id, asset as AssetRow))) {
    throw new ApiError("forbidden", "Eligibility check required before subscribing (simulated, valid for 24h)", { code: "eligibility_required" });
  }
  const units = unitsFor(input.amount, asset.price_per_unit);
  if (units === "0") throw new ApiError("validation_failed", "Amount is too small to buy any units");

  const id = (await one<{ id: string }>("select gen_random_uuid() as id"))!.id;
  const memo = memoFor(id);
  const expiresAtSec = Math.floor(Date.now() / 1000) + TX_WINDOW_SEC;
  const gw = await gateway();
  const receive = asset.kind === "classic" && asset.stellar_asset_code && asset.stellar_asset_issuer
    ? { code: asset.stellar_asset_code, issuer: asset.stellar_asset_issuer } : null;
  let built: { xdr: string; trustlineAdded: boolean };
  try {
    built = await gw.buildSubscriptionTx({ investor: input.wallet, treasury: asset.treasury_account, paymentAsset: asset.payment_asset, amount: input.amount, memo, receiveAsset: receive, expiresAtSec });
  } catch (e) { throw mapGatewayError(e); }

  try {
    const row = await one<SubRow>(
      `insert into subscriptions(id, asset_id, application_id, investor_id, amount, units, status, memo, unsigned_xdr, idempotency_key, expires_at)
       values ($1,$2,$3,$4,$5,$6,'prepared',$7,$8,$9,to_timestamp($10)) returning *`,
      [id, asset.id, appId, investor.id, input.amount, units, memo, built.xdr, idempotencyKey ?? null, expiresAtSec]);
    return presentSub(row!, { trustlineAdded: built.trustlineAdded, assetSymbol: asset.symbol, wallet: input.wallet });
  } catch (e) {
    if ((e as { code?: string }).code === "23505" && idempotencyKey) {
      const existing = await one<SubRow>("select * from subscriptions where application_id = $1 and idempotency_key = $2", [appId, idempotencyKey]);
      if (existing) return presentSub(existing);
    }
    throw e;
  }
}

export async function submitSubscription(appId: string, subId: string, signedXdr: string) {
  const sub = await loadSub(appId, subId);
  // Idempotent: a second submit of the same subscription never double-submits.
  if (sub.status !== "prepared") return presentSub(await reconcile(sub));
  if (new Date(sub.expires_at).getTime() + EXPIRY_GRACE_SEC * 1000 < Date.now()) {
    await query("update subscriptions set status='expired', failure_reason='Transaction window elapsed before submission', updated_at=now() where id=$1 and status='prepared'", [sub.id]);
    throw new ApiError("conflict", "This subscription expired. Prepare a new one.");
  }
  assertSameTransaction(sub.unsigned_xdr!, signedXdr);

  // Claim: only one concurrent request moves prepared -> submitted.
  const claimed = await one<SubRow>("update subscriptions set status='submitted', updated_at=now() where id=$1 and status='prepared' returning *", [sub.id]);
  if (!claimed) return presentSub(await reconcile(await loadSub(appId, subId)));

  const gw = await gateway();
  try {
    const { hash } = await gw.submitTransaction(signedXdr);
    const row = await one<SubRow>("update subscriptions set status='pending', tx_hash=$2, updated_at=now() where id=$1 returning *", [sub.id, hash]);
    return presentSub(await reconcile(row!));
  } catch (e) {
    if (e instanceof GatewayError && e.kind === "rejected") {
      const row = await one<SubRow>("update subscriptions set status='failed', failure_reason=$2, updated_at=now() where id=$1 returning *", [sub.id, e.message]);
      return presentSub(row!);
    }
    // Network trouble: outcome unknown. Roll back to prepared so the client can retry safely (same signed tx is idempotent on-chain).
    await query("update subscriptions set status='prepared', updated_at=now() where id=$1 and status='submitted'", [sub.id]);
    throw mapGatewayError(e);
  }
}

export async function getSubscription(appId: string, subId: string) {
  return presentSub(await reconcile(await loadSub(appId, subId)));
}

async function loadSub(appId: string, subId: string): Promise<SubRow> {
  if (!/^[0-9a-f-]{36}$/.test(subId)) throw notFound("Subscription");
  const s = await one<SubRow>("select * from subscriptions where id = $1", [subId]);
  if (!s) throw notFound("Subscription");
  if (s.application_id !== appId) throw forbidden("Subscription belongs to another application");
  return s;
}

/** Moves a subscription forward ONLY from what the network reports. Never trusts a client-supplied hash. */
export async function reconcile(sub: SubRow): Promise<SubRow> {
  if (sub.status === "prepared" && new Date(sub.expires_at).getTime() + EXPIRY_GRACE_SEC * 1000 < Date.now()) {
    return (await one<SubRow>("update subscriptions set status='expired', failure_reason='Transaction window elapsed', updated_at=now() where id=$1 and status='prepared' returning *", [sub.id])) ?? sub;
  }
  let cur = sub;
  if (cur.status === "pending" && cur.tx_hash) {
    const gw = await gateway();
    let chain;
    try { chain = await gw.getTransaction(cur.tx_hash); } catch { return cur; } // network hiccup: stay pending
    if (!chain) {
      const windowOver = new Date(cur.expires_at).getTime() + EXPIRY_GRACE_SEC * 1000 < Date.now();
      if (windowOver) cur = (await one<SubRow>("update subscriptions set status='failed', failure_reason='Transaction never appeared on the network before its time window closed', updated_at=now() where id=$1 and status='pending' returning *", [cur.id])) ?? cur;
      return cur;
    }
    const asset = await getAsset(cur.asset_id, { onlyActive: false });
    const investor = (await one<{ wallet_address: string }>("select wallet_address from investors where id = $1", [cur.investor_id]))!;
    const verdict = verifySubscriptionPayment(chain, { investor: investor.wallet_address, treasury: asset.treasury_account, paymentAsset: asset.payment_asset, amount: cur.amount, memo: cur.memo });
    cur = verdict.ok
      ? (await one<SubRow>("update subscriptions set status='confirmed', ledger=$2, verified_at=now(), failure_reason=null, updated_at=now() where id=$1 and status='pending' returning *", [cur.id, chain.ledger])) ?? cur
      : (await one<SubRow>("update subscriptions set status='failed', failure_reason=$2, ledger=$3, updated_at=now() where id=$1 and status='pending' returning *", [cur.id, verdict.reason, chain.ledger])) ?? cur;
  }
  if (cur.status === "confirmed") cur = await finishConfirmed(cur);
  return cur;
}

/** After a verified payment: deliver demo units and anchor the record on-chain, each only when configured. */
async function finishConfirmed(sub: SubRow): Promise<SubRow> {
  let cur = sub;
  const gw = await gateway();
  const asset = await getAsset(cur.asset_id, { onlyActive: false });
  const investor = (await one<{ wallet_address: string }>("select wallet_address from investors where id = $1", [cur.investor_id]))!;
  if (cur.delivery_status !== "delivered" && asset.is_demo && asset.kind === "classic" && gw.isConfigured("delivery") && asset.stellar_asset_code && asset.stellar_asset_issuer) {
    try {
      const { hash } = await gw.deliverAsset({ code: asset.stellar_asset_code, issuer: asset.stellar_asset_issuer, to: investor.wallet_address, units: cur.units, memo: cur.memo });
      cur = (await one<SubRow>("update subscriptions set delivery_status='delivered', delivery_tx_hash=$2, updated_at=now() where id=$1 and delivery_status <> 'delivered' returning *", [cur.id, hash])) ?? cur;
    } catch {
      cur = (await one<SubRow>("update subscriptions set delivery_status='failed', updated_at=now() where id=$1 and delivery_status <> 'delivered' returning *", [cur.id])) ?? cur;
    }
  }
  if (!cur.onchain_record_tx && gw.isConfigured("distribution") && cur.tx_hash) {
    try {
      const w = await gw.recordSubscriptionOnChain({ subscriptionId: cur.id, assetId: cur.asset_id, investor: investor.wallet_address, amount: cur.amount, paymentTxHash: cur.tx_hash });
      cur = (await one<SubRow>("update subscriptions set onchain_record_tx=$2, updated_at=now() where id=$1 returning *", [cur.id, w.txHash])) ?? cur;
    } catch { /* retried on next read; payment confirmation does not depend on it */ }
  }
  return cur;
}

function assertSameTransaction(unsignedXdr: string, signedXdr: string) {
  try {
    const p = env().STELLAR_NETWORK_PASSPHRASE;
    const a = new Transaction(unsignedXdr, p); const b = new Transaction(signedXdr, p);
    if (Buffer.from(a.hash()).toString("hex") !== Buffer.from(b.hash()).toString("hex")) throw new Error("mismatch");
    if (b.signatures.length === 0) throw new Error("unsigned");
  } catch {
    throw new ApiError("bad_request", "The signed transaction does not match the prepared subscription");
  }
}

function mapGatewayError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  if (e instanceof GatewayError) return new ApiError(e.kind === "rejected" ? "bad_request" : "upstream_error", e.message, e.resultCodes);
  return new ApiError("upstream_error", "Could not reach the Stellar network");
}

export function presentSub(s: SubRow, extra: { trustlineAdded?: boolean; assetSymbol?: string; wallet?: string } = {}) {
  return {
    id: s.id, assetId: s.asset_id, applicationId: s.application_id, amount: norm(s.amount), units: norm(s.units), status: s.status, memo: s.memo,
    txHash: s.tx_hash, ledger: s.ledger ? Number(s.ledger) : null, failureReason: s.failure_reason, expiresAt: s.expires_at, verifiedAt: s.verified_at,
    delivery: { status: s.delivery_status, txHash: s.delivery_tx_hash },
    onChainRecordTx: s.onchain_record_tx,
    // Unsigned XDR only while the client still has to sign it.
    unsignedXdr: s.status === "prepared" ? s.unsigned_xdr : undefined,
    networkPassphrase: s.status === "prepared" ? env().STELLAR_NETWORK_PASSPHRASE : undefined,
    review: s.status === "prepared" ? { ...extra } : undefined,
    createdAt: s.created_at,
  };
}

export async function listSubscriptions(filter: { appId?: string; appIds?: string[]; investorId?: string; assetId?: string; issuerUserId?: string }, limit: number, offset: number) {
  const where: string[] = []; const params: unknown[] = [];
  if (filter.appId) { params.push(filter.appId); where.push(`s.application_id = $${params.length}`); }
  if (filter.investorId) { params.push(filter.investorId); where.push(`s.investor_id = $${params.length}`); }
  if (filter.assetId) { params.push(filter.assetId); where.push(`s.asset_id = $${params.length}`); }
  if (filter.appIds) { params.push(filter.appIds); where.push(`s.application_id = any($${params.length})`); }
  if (filter.issuerUserId) { params.push(filter.issuerUserId); where.push(`iss.owner_user_id = $${params.length}`); }
  const w = where.length ? "where " + where.join(" and ") : "";
  const rows = await query<SubRow & { wallet_address: string; symbol: string }>(
    `select s.*, i.wallet_address, a.symbol from subscriptions s join investors i on i.id = s.investor_id join assets a on a.id = s.asset_id join issuers iss on iss.id = a.issuer_id ${w}
     order by s.created_at desc limit $${params.length + 1} offset $${params.length + 2}`, [...params, limit, offset]);
  const total = await one<{ n: string }>(`select count(*)::text n from subscriptions s join assets a on a.id = s.asset_id join issuers iss on iss.id = a.issuer_id ${w}`, params);
  return { rows: rows.rows.map(r => ({ ...presentSub(r), wallet: r.wallet_address, symbol: r.symbol })), total: Number(total?.n ?? 0) };
}
