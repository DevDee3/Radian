import { z } from "zod";
import { one, query } from "../db";
import { ApiError, notFound } from "../errors";
import { stellarAccount } from "./issuers";
import { cmp, norm } from "@/lib/decimal";
import type { AssetRow } from "./assets";

export async function upsertInvestor(wallet: string): Promise<{ id: string; wallet_address: string }> {
  return (await one<{ id: string; wallet_address: string }>(
    "insert into investors(wallet_address) values ($1) on conflict (wallet_address) do update set wallet_address = excluded.wallet_address returning id, wallet_address", [wallet]))!;
}

export async function investorByRef(ref: string) {
  const r = /^G[A-Z2-7]{55}$/.test(ref)
    ? await one<{ id: string; wallet_address: string }>("select id, wallet_address from investors where wallet_address = $1", [ref])
    : /^[0-9a-f-]{36}$/.test(ref) ? await one<{ id: string; wallet_address: string }>("select id, wallet_address from investors where id = $1", [ref]) : null;
  if (!r) throw notFound("Investor");
  return r;
}

export const eligibilityInput = z.object({
  wallet: stellarAccount,
  region: z.string().length(2).toUpperCase().optional(),
  acknowledgedDemo: z.boolean(),
});

export const ELIGIBILITY_NOTICE = "SIMULATED eligibility check for demonstration only. This is not identity verification, KYC or AML screening.";
const FRESH_HOURS = 24;

export async function runEligibility(appId: string, asset: AssetRow, input: z.infer<typeof eligibilityInput>) {
  const inv = await upsertInvestor(input.wallet);
  const cfg = asset.eligibility;
  const reasons: string[] = [];
  if (cfg.requireDemoKyc && !input.acknowledgedDemo) reasons.push("Acknowledge the simulated verification to continue");
  if (cfg.allowedRegions.length > 0 && (!input.region || !cfg.allowedRegions.includes(input.region))) reasons.push(`Region must be one of: ${cfg.allowedRegions.join(", ")}`);
  const passed = reasons.length === 0;
  const row = await one<{ id: string; created_at: string }>(
    "insert into eligibility_checks(investor_id, asset_id, application_id, passed, details) values ($1,$2,$3,$4,$5) returning id, created_at",
    [inv.id, asset.id, appId, passed, JSON.stringify({ region: input.region ?? null, reasons })]);
  return { id: row!.id, passed, simulated: true, notice: ELIGIBILITY_NOTICE, reasons, checkedAt: row!.created_at };
}

export async function hasFreshEligibility(investorId: string, asset: AssetRow): Promise<boolean> {
  if (!asset.eligibility.requireDemoKyc && asset.eligibility.allowedRegions.length === 0) return true;
  const r = await one<{ passed: boolean }>(
    `select passed from eligibility_checks where investor_id = $1 and asset_id = $2 and created_at > now() - ($3 || ' hours')::interval order by created_at desc limit 1`,
    [investorId, asset.id, String(FRESH_HOURS)]);
  return r?.passed === true;
}

export function assertMinAmount(asset: AssetRow, amount: string) {
  if (cmp(amount, asset.min_subscription) < 0) throw new ApiError("validation_failed", `Minimum subscription is ${asset.min_subscription}`);
  const extra = asset.eligibility.minAmount;
  if (extra && cmp(amount, extra) < 0) throw new ApiError("validation_failed", `Eligibility requires at least ${extra}`);
}

export async function portfolio(investorId: string, appId?: string) {
  const params: unknown[] = [investorId]; let appFilter = "";
  if (appId) { params.push(appId); appFilter = `and s.application_id = $2`; }
  const holdings = await query<{
    asset_id: string; symbol: string; name: string; is_demo: boolean; units: string; invested: string; payment_asset: string; delivered_units: string;
    redemption_requested: string; redemption_approved: string;
  }>(`
    select a.id as asset_id, a.symbol, a.name, a.is_demo, a.payment_asset,
      coalesce(sum(s.units) filter (where s.status = 'confirmed'), 0)::text as units,
      coalesce(sum(s.amount) filter (where s.status = 'confirmed'), 0)::text as invested,
      coalesce(sum(s.units) filter (where s.status = 'confirmed' and s.delivery_status = 'delivered'), 0)::text as delivered_units,
      coalesce((select sum(r.units) from redemptions r where r.asset_id = a.id and r.investor_id = $1 and r.status = 'requested'), 0)::text as redemption_requested,
      coalesce((select sum(r.units) from redemptions r where r.asset_id = a.id and r.investor_id = $1 and r.status = 'approved'), 0)::text as redemption_approved
    from subscriptions s join assets a on a.id = s.asset_id
    where s.investor_id = $1 ${appFilter} and s.status = 'confirmed'
    group by a.id, a.symbol, a.name, a.is_demo, a.payment_asset`, params);
  return holdings.rows.map(h => ({ ...h, units: norm(h.units), invested: norm(h.invested), delivered_units: norm(h.delivered_units), redemption_requested: norm(h.redemption_requested), redemption_approved: norm(h.redemption_approved) }));
}

export async function availableUnits(investorId: string, assetId: string): Promise<string> {
  const r = await one<{ avail: string }>(`
    select (coalesce((select sum(units) from subscriptions where investor_id=$1 and asset_id=$2 and status='confirmed'),0)
          - coalesce((select sum(units) from redemptions where investor_id=$1 and asset_id=$2 and status in ('requested','approved')),0))::text as avail`,
    [investorId, assetId]);
  return norm(r?.avail ?? "0");
}
