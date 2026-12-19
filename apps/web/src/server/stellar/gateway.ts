// Boundary between Radian business logic and the Stellar network.
// Services depend on this interface only; the real implementation lives in ./horizon.ts and tests inject a fake.

export class GatewayError extends Error {
  constructor(readonly kind: "rejected" | "network" | "config", message: string, readonly resultCodes?: unknown) { super(message); }
}

export interface ChainOperation {
  type: string;
  to?: string;
  amount?: string;
  assetType?: string;
  assetCode?: string;
  assetIssuer?: string;
}
export interface ChainTx {
  hash: string;
  successful: boolean;
  ledger: number;
  sourceAccount: string;
  memo?: string;
  operations: ChainOperation[];
}

export interface SubscriptionTxParams {
  investor: string;
  treasury: string;
  paymentAsset: string;           // 'native' | 'CODE:ISSUER'
  amount: string;
  memo: string;
  receiveAsset: { code: string; issuer: string } | null; // trustline requested when set
  expiresAtSec: number;
}

export interface OnChainWrite { txHash: string }

export interface StellarGateway {
  buildSubscriptionTx(p: SubscriptionTxParams): Promise<{ xdr: string; trustlineAdded: boolean }>;
  /** Submits a signed XDR. Resolves with the hash once the network ACCEPTS it; verification is separate. */
  submitTransaction(signedXdr: string): Promise<{ hash: string }>;
  /** Fetches the transaction as recorded by the network; null if not found (yet). */
  getTransaction(hash: string): Promise<ChainTx | null>;
  deliverAsset(p: { code: string; issuer: string; to: string; units: string; memo: string }): Promise<{ hash: string }>;
  isConfigured(feature: "delivery" | "registry" | "distribution"): boolean;
  registerIssuerOnChain(p: { issuerId: string; owner: string; metadataHash: string }): Promise<OnChainWrite>;
  registerAssetOnChain(p: { assetId: string; issuerId: string; metadataHash: string; reference: string }): Promise<OnChainWrite>;
  recordSubscriptionOnChain(p: { subscriptionId: string; assetId: string; investor: string; amount: string; paymentTxHash: string }): Promise<OnChainWrite>;
}

let override: StellarGateway | null = null;
let real: StellarGateway | null = null;

export function setGatewayForTests(g: StellarGateway | null) { override = g; }
export async function gateway(): Promise<StellarGateway> {
  if (override) return override;
  if (!real) real = (await import("./horizon")).createHorizonGateway();
  return real;
}
