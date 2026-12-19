export interface Org { id: string; name: string; website: string | null; description: string | null; stellar_account: string | null; status: string; onchain_tx_hash: string | null; created_at: string }
export interface MyAsset {
  id: string; name: string; symbol: string; category: string; description: string; kind: "classic" | "soroban"; issuer_name?: string;
  stellar_asset_code: string | null; stellar_asset_issuer: string | null; contract_address: string | null; reference_url: string | null;
  min_subscription: string; price_per_unit: string; payment_asset: string; treasury_account?: string; distribution_status?: "draft" | "active" | "paused";
  is_demo: boolean; anchored_on_chain: boolean; onchain_tx_hash: string | null;
  eligibility: { requireDemoKyc: boolean; minAmount: string | null; allowedRegions: string[] };
}
export interface Totals { registered_assets: string; active_applications: string; total_subscriptions: string; confirmed: string; pending: string; failed: string; redemption_requests: string; redemptions_open: string }
export interface IssuerAnalytics { totals: Totals; volumeByPaymentAsset: { payment_asset: string; volume: string }[]; daily: { day: string; confirmed: string; total: string }[] }
