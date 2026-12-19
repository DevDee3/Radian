import { z } from "zod";
import { one, query } from "../db";
import { ApiError, forbidden, notFound } from "../errors";
import { sha256Hex } from "../crypto";
import { isDecimal, norm } from "@/lib/decimal";
import { stellarAccount, issuerByOwner } from "./issuers";

const decimal = z.string().refine(isDecimal, "Use a decimal with up to 7 places, e.g. 10.5").refine(s => Number(s) > 0, "Must be greater than 0");

export const eligibilityConfig = z.object({
  requireDemoKyc: z.boolean().default(true),
  minAmount: decimal.nullable().default(null),
  allowedRegions: z.array(z.string().length(2)).default([]),
});

const paymentAsset = z.string().regex(/^(native|[A-Za-z0-9]{1,12}:G[A-Z2-7]{55})$/, "Use 'native' or CODE:ISSUER");

export const assetInput = z.object({
  name: z.string().trim().min(2).max(120),
  symbol: z.string().regex(/^[A-Za-z0-9]{1,12}$/),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(4000).default(""),
  kind: z.enum(["classic", "soroban"]),
  stellarAssetCode: z.string().regex(/^[A-Za-z0-9]{1,12}$/).optional(),
  stellarAssetIssuer: stellarAccount.optional(),
  contractAddress: z.string().regex(/^C[A-Z2-7]{55}$/, "Must be a Soroban contract address (C...)").optional(),
  network: z.literal("testnet").default("testnet"),
  referenceUrl: z.url().optional(),
  minSubscription: decimal,
  pricePerUnit: decimal.default("1"),
  paymentAsset: paymentAsset.default("native"),
  treasuryAccount: stellarAccount,
  distributionStatus: z.enum(["draft", "active", "paused"]).default("draft"),
  eligibility: eligibilityConfig.default({ requireDemoKyc: true, minAmount: null, allowedRegions: [] }),
  isDemo: z.boolean().default(false),
}).superRefine((v, ctx) => {
  if (v.kind === "classic" && (!v.stellarAssetCode || !v.stellarAssetIssuer)) ctx.addIssue({ code: "custom", message: "Classic assets need stellarAssetCode and stellarAssetIssuer", path: ["stellarAssetCode"] });
  if (v.kind === "soroban" && !v.contractAddress) ctx.addIssue({ code: "custom", message: "Soroban assets need contractAddress", path: ["contractAddress"] });
});

export const assetPatch = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(4000),
  referenceUrl: z.url(),
  minSubscription: decimal,
  pricePerUnit: decimal,
  distributionStatus: z.enum(["draft", "active", "paused"]),
  eligibility: eligibilityConfig,
}).partial().refine(o => Object.keys(o).length > 0, "Nothing to update");

export interface AssetRow {
  id: string; issuer_id: string; name: string; symbol: string; category: string; description: string; kind: "classic" | "soroban";
  stellar_asset_code: string | null; stellar_asset_issuer: string | null; contract_address: string | null; network: string;
  reference_url: string | null; min_subscription: string; price_per_unit: string; payment_asset: string; treasury_account: string;
  distribution_status: "draft" | "active" | "paused"; eligibility: z.infer<typeof eligibilityConfig>; is_demo: boolean;
  metadata_hash: string | null; onchain_tx_hash: string | null; created_at: string; updated_at: string;
}

/** Canonical hash of the registered metadata: what the on-chain registry commits to. */
export function metadataHash(a: Pick<AssetRow, "name" | "symbol" | "category" | "description" | "kind" | "stellar_asset_code" | "stellar_asset_issuer" | "contract_address" | "reference_url">): string {
  const canon = JSON.stringify([a.name, a.symbol, a.category, a.description, a.kind, a.stellar_asset_code, a.stellar_asset_issuer, a.contract_address, a.reference_url]);
  return sha256Hex(canon);
}

export async function createAsset(userId: string, input: z.infer<typeof assetInput>) {
  const issuer = await issuerByOwner(userId);
  if (!issuer) throw new ApiError("bad_request", "Register your organisation before registering assets");
  const hash = metadataHash({
    name: input.name, symbol: input.symbol, category: input.category, description: input.description, kind: input.kind,
    stellar_asset_code: input.stellarAssetCode ?? null, stellar_asset_issuer: input.stellarAssetIssuer ?? null,
    contract_address: input.contractAddress ?? null, reference_url: input.referenceUrl ?? null,
  });
  try {
    return (await one<AssetRow>(
      `insert into assets(issuer_id,name,symbol,category,description,kind,stellar_asset_code,stellar_asset_issuer,contract_address,network,
        reference_url,min_subscription,price_per_unit,payment_asset,treasury_account,distribution_status,eligibility,is_demo,metadata_hash)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) returning *`,
      [issuer.id, input.name, input.symbol, input.category, input.description, input.kind, input.stellarAssetCode ?? null, input.stellarAssetIssuer ?? null,
        input.contractAddress ?? null, input.network, input.referenceUrl ?? null, input.minSubscription, input.pricePerUnit, input.paymentAsset,
        input.treasuryAccount, input.distributionStatus, JSON.stringify(input.eligibility), input.isDemo, hash],
    ))!;
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new ApiError("conflict", `You already registered an asset with symbol ${input.symbol}`);
    throw e;
  }
}

export async function updateAsset(userId: string, assetId: string, patch: z.infer<typeof assetPatch>) {
  const asset = await assertAssetOwner(userId, assetId);
  const map: Record<string, [string, unknown]> = {
    name: ["name", patch.name], category: ["category", patch.category], description: ["description", patch.description],
    referenceUrl: ["reference_url", patch.referenceUrl], minSubscription: ["min_subscription", patch.minSubscription],
    pricePerUnit: ["price_per_unit", patch.pricePerUnit], distributionStatus: ["distribution_status", patch.distributionStatus],
    eligibility: ["eligibility", patch.eligibility ? JSON.stringify(patch.eligibility) : undefined],
  };
  const sets: string[] = []; const params: unknown[] = [];
  for (const [k, [col, val]] of Object.entries(map)) if ((patch as Record<string, unknown>)[k] !== undefined) { params.push(val); sets.push(`${col} = $${params.length}`); }
  params.push(asset.id);
  const updated = (await one<AssetRow>(`update assets set ${sets.join(", ")}, updated_at = now() where id = $${params.length} returning *`, params))!;
  const newHash = metadataHash(updated);
  if (newHash !== updated.metadata_hash) {
    // Metadata changed: the previous on-chain anchor no longer matches until re-anchored.
    return (await one<AssetRow>("update assets set metadata_hash = $1, onchain_tx_hash = null where id = $2 returning *", [newHash, updated.id]))!;
  }
  return updated;
}

export async function assertAssetOwner(userId: string, assetId: string): Promise<AssetRow> {
  const a = await one<AssetRow>("select a.* from assets a join issuers i on i.id = a.issuer_id where a.id = $1 and i.owner_user_id = $2", [assetId, userId]);
  if (!a) {
    if (await one("select 1 from assets where id = $1", [assetId])) throw forbidden("You do not own this asset");
    throw notFound("Asset");
  }
  return a;
}

export interface AssetFilter { onlyActive: boolean; ownerUserId?: string; category?: string; issuerId?: string }

export async function listAssets(f: AssetFilter, limit: number, offset: number) {
  const where: string[] = []; const params: unknown[] = [];
  if (f.onlyActive) where.push("a.distribution_status = 'active'");
  if (f.ownerUserId) { params.push(f.ownerUserId); where.push(`i.owner_user_id = $${params.length}`); }
  if (f.category) { params.push(f.category); where.push(`a.category = $${params.length}`); }
  if (f.issuerId) { params.push(f.issuerId); where.push(`a.issuer_id = $${params.length}`); }
  const w = where.length ? "where " + where.join(" and ") : "";
  const base = `from assets a join issuers i on i.id = a.issuer_id ${w}`;
  const rows = await query<AssetRow & { issuer_name: string }>(
    `select a.*, i.name as issuer_name ${base} order by a.created_at desc limit $${params.length + 1} offset $${params.length + 2}`, [...params, limit, offset]);
  const total = await one<{ n: string }>(`select count(*)::text n ${base}`, params);
  return { rows: rows.rows, total: Number(total?.n ?? 0) };
}

export async function getAsset(id: string, opts: { onlyActive: boolean; ownerUserId?: string }) {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw notFound("Asset");
  const r = await one<AssetRow & { issuer_name: string; issuer_owner: string }>(
    `select a.*, i.name as issuer_name, i.owner_user_id as issuer_owner from assets a join issuers i on i.id = a.issuer_id where a.id = $1`, [id]);
  if (!r) throw notFound("Asset");
  const owns = opts.ownerUserId && r.issuer_owner === opts.ownerUserId;
  if (opts.onlyActive && !owns && r.distribution_status !== "active") throw notFound("Asset");
  const { issuer_owner: _o, ...rest } = r;
  return rest;
}

/** Public shape: drops nothing sensitive, adds explicit honesty flags. */
export function presentAsset(a: AssetRow & { issuer_name?: string }) {
  return {
    ...a,
    min_subscription: norm(a.min_subscription),
    price_per_unit: norm(a.price_per_unit),
    anchored_on_chain: Boolean(a.onchain_tx_hash),
    disclaimer: a.is_demo
      ? "DEMO asset on Stellar Testnet. Not a real financial instrument; no backing or redemption value."
      : "Registration on Radian does not create, back or legally issue the underlying instrument.",
  };
}

// ---- On-chain anchoring (Soroban registry). Off-chain rows stay the source for display;
// ---- `onchain_tx_hash` is set ONLY after the network confirmed the contract call.
import { gateway, GatewayError } from "../stellar/gateway";

export async function anchorAsset(userId: string, assetId: string) {
  const asset = await assertAssetOwner(userId, assetId);
  const issuer = (await one<{ id: string; name: string; website: string | null; description: string | null; stellar_account: string | null }>(
    "select id, name, website, description, stellar_account from issuers where id = $1", [asset.issuer_id]))!;
  if (!issuer.stellar_account) throw new ApiError("bad_request", "Set your organisation's Stellar account before anchoring on-chain");
  const gw = await gateway();
  if (!gw.isConfigured("registry")) throw new ApiError("conflict", "The Radian registry contract is not configured on this deployment");
  try {
    const issuerHash = sha256Hex(JSON.stringify([issuer.name, issuer.website, issuer.description, issuer.stellar_account]));
    const i = await gw.registerIssuerOnChain({ issuerId: issuer.id, owner: issuer.stellar_account, metadataHash: issuerHash });
    await query("update issuers set onchain_tx_hash = $1 where id = $2", [i.txHash, issuer.id]);
    const reference = asset.kind === "classic" ? `${asset.stellar_asset_code}:${asset.stellar_asset_issuer}` : asset.contract_address!;
    const a = await gw.registerAssetOnChain({ assetId: asset.id, issuerId: issuer.id, metadataHash: asset.metadata_hash!, reference });
    return (await one<AssetRow>("update assets set onchain_tx_hash = $1 where id = $2 returning *", [a.txHash, asset.id]))!;
  } catch (e) {
    if (e instanceof GatewayError) throw new ApiError(e.kind === "rejected" ? "bad_request" : "upstream_error", e.message);
    throw e;
  }
}
