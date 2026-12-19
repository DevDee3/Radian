import { z } from "zod";
import { one, query, withTx } from "../db";
import { ApiError, forbidden, notFound } from "../errors";
import { cmp, norm } from "@/lib/decimal";
import { getAsset } from "./assets";
import { availableUnits, investorByRef } from "./investors";
import { stellarAccount } from "./issuers";

export const redemptionInput = z.object({
  assetId: z.uuid(),
  wallet: stellarAccount,
  units: z.string().regex(/^\d+(\.\d{1,7})?$/),
});
export const decisionInput = z.object({ decision: z.enum(["approved", "rejected"]), note: z.string().trim().max(500).optional() });

export const REDEMPTION_NOTICE =
  "A redemption request records intent only. Radian does not move funds or settle redemptions; settlement is handled off-platform by the issuer.";

export async function createRedemption(appId: string, input: z.infer<typeof redemptionInput>) {
  const asset = await getAsset(input.assetId, { onlyActive: true });
  const inv = await investorByRef(input.wallet).catch(() => { throw new ApiError("bad_request", "No holdings found for this wallet"); });
  const avail = await availableUnits(inv.id, asset.id);
  if (cmp(input.units, "0") <= 0) throw new ApiError("validation_failed", "Units must be greater than 0");
  if (cmp(input.units, avail) > 0) throw new ApiError("validation_failed", `Only ${avail} units are available to redeem`);
  return withTx(async (c) => {
    const r = (await c.query("insert into redemptions(asset_id, investor_id, application_id, units) values ($1,$2,$3,$4) returning *", [asset.id, inv.id, appId, input.units])).rows[0];
    await c.query("insert into redemption_events(redemption_id, from_status, to_status) values ($1, null, 'requested')", [r.id]);
    return presentRedemption(r, input.wallet);
  });
}

export async function decideRedemption(userId: string, redemptionId: string, d: z.infer<typeof decisionInput>) {
  if (!/^[0-9a-f-]{36}$/.test(redemptionId)) throw notFound("Redemption");
  return withTx(async (c) => {
    const r = (await c.query(
      `select r.*, i.owner_user_id from redemptions r join assets a on a.id = r.asset_id join issuers i on i.id = a.issuer_id where r.id = $1 for update of r`, [redemptionId])).rows[0];
    if (!r) throw notFound("Redemption");
    if (r.owner_user_id !== userId) throw forbidden("This redemption belongs to another issuer");
    if (r.status !== "requested") throw new ApiError("conflict", `Redemption already ${r.status}`);
    const u = (await c.query("update redemptions set status=$2, note=$3, reviewed_by=$4, reviewed_at=now() where id=$1 returning *", [redemptionId, d.decision, d.note ?? null, userId])).rows[0];
    await c.query("insert into redemption_events(redemption_id, from_status, to_status, actor_user_id) values ($1,'requested',$2,$3)", [redemptionId, d.decision, userId]);
    return presentRedemption(u);
  });
}

export function presentRedemption(r: Record<string, unknown>, wallet?: string) {
  return {
    id: r.id, assetId: r.asset_id, applicationId: r.application_id, units: norm(String(r.units)), status: r.status, note: r.note ?? null,
    reviewedAt: r.reviewed_at ?? null, createdAt: r.created_at, wallet,
    settlement: "not_performed_by_radian", notice: REDEMPTION_NOTICE,
  };
}

export async function listRedemptions(filter: { issuerUserId?: string; appId?: string; investorId?: string; assetId?: string }, limit: number, offset: number) {
  const where: string[] = []; const params: unknown[] = [];
  if (filter.issuerUserId) { params.push(filter.issuerUserId); where.push(`i.owner_user_id = $${params.length}`); }
  if (filter.appId) { params.push(filter.appId); where.push(`r.application_id = $${params.length}`); }
  if (filter.investorId) { params.push(filter.investorId); where.push(`r.investor_id = $${params.length}`); }
  if (filter.assetId) { params.push(filter.assetId); where.push(`r.asset_id = $${params.length}`); }
  const w = where.length ? "where " + where.join(" and ") : "";
  const from = `from redemptions r join assets a on a.id = r.asset_id join issuers i on i.id = a.issuer_id join investors inv on inv.id = r.investor_id ${w}`;
  const rows = await query(`select r.*, a.symbol, inv.wallet_address ${from} order by r.created_at desc limit $${params.length + 1} offset $${params.length + 2}`, [...params, limit, offset]);
  const total = await one<{ n: string }>(`select count(*)::text n ${from}`, params);
  return { rows: rows.rows.map(r => ({ ...presentRedemption(r, r.wallet_address), symbol: r.symbol })), total: Number(total?.n ?? 0) };
}
