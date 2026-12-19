export type Network = "testnet";

export interface Asset {
  id: string;
  issuerId: string;
  issuerName?: string;
  name: string;
  symbol: string;
  category: string;
  description: string;
  kind: "classic" | "soroban";
  stellarAssetCode: string | null;
  stellarAssetIssuer: string | null;
  contractAddress: string | null;
  network: Network;
  referenceUrl: string | null;
  minSubscription: string;
  pricePerUnit: string;
  paymentAsset: string;
  distributionStatus: "draft" | "active" | "paused";
  eligibility: { requireDemoKyc: boolean; minAmount: string | null; allowedRegions: string[] };
  isDemo: boolean;
  /** True only when the Soroban registry write was confirmed by the network. */
  anchoredOnChain: boolean;
  onchainTxHash: string | null;
  disclaimer: string;
}

export interface Issuer {
  id: string;
  name: string;
  website: string | null;
  description: string | null;
  stellarAccount: string | null;
  onchainTxHash: string | null;
}

export type SubscriptionStatus = "prepared" | "submitted" | "pending" | "confirmed" | "failed" | "expired";

export interface Subscription {
  id: string;
  assetId: string;
  amount: string;
  units: string;
  status: SubscriptionStatus;
  memo: string;
  txHash: string | null;
  ledger: number | null;
  failureReason: string | null;
  expiresAt: string;
  verifiedAt: string | null;
  delivery: { status: "not_started" | "delivered" | "failed"; txHash: string | null };
  onChainRecordTx: string | null;
  unsignedXdr?: string;
  networkPassphrase?: string;
  review?: { trustlineAdded?: boolean; assetSymbol?: string; wallet?: string };
  createdAt: string;
  symbol?: string;
  wallet?: string;
}

export interface EligibilityResult {
  id: string;
  passed: boolean;
  /** Always true: Radian eligibility checks are simulated and are not identity verification. */
  simulated: true;
  notice: string;
  reasons: string[];
  checkedAt: string;
}

export interface Holding {
  assetId: string;
  symbol: string;
  name: string;
  isDemo: boolean;
  units: string;
  invested: string;
  paymentAsset: string;
  deliveredUnits: string;
  redemptionRequested: string;
  redemptionApproved: string;
}

export interface Redemption {
  id: string;
  assetId: string;
  symbol?: string;
  units: string;
  status: "requested" | "approved" | "rejected";
  note: string | null;
  createdAt: string;
  reviewedAt: string | null;
  settlement: "not_performed_by_radian";
  notice: string;
}

export interface Page<T> { data: T[]; meta: { page: number; limit: number; total: number } }

export interface WalletAdapter {
  /** Prompt the user to connect (if needed) and return the Stellar public key. */
  connect(): Promise<string>;
  disconnect?(): Promise<void>;
  /** Sign a transaction XDR for the given network. Must reject if the user declines. */
  signTransaction(xdr: string, opts: { networkPassphrase: string; address: string }): Promise<string>;
}

export interface RadianTheme {
  mode?: "dark" | "light";
  accent?: string;
  radius?: number;
  density?: "comfortable" | "compact";
}
