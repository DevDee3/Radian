import type { WalletAdapter } from "../types";

/**
 * Wallet adapter backed by Stellar Wallets Kit (Varial/Freighter, xBull, Lobstr, WalletConnect for mobile, ...).
 * Requires the optional peer dependency `@creit.tech/stellar-wallets-kit` (v2).
 */
export function createWalletsKitAdapter(opts: { network?: "testnet" } = {}): WalletAdapter {
  let ready: Promise<typeof import("@creit.tech/stellar-wallets-kit/sdk")["StellarWalletsKit"]> | null = null;
  const kit = () => (ready ??= (async () => {
    const [{ StellarWalletsKit }, { defaultModules }, { Networks }] = await Promise.all([
      import("@creit.tech/stellar-wallets-kit/sdk"),
      import("@creit.tech/stellar-wallets-kit/modules/utils"),
      import("@creit.tech/stellar-wallets-kit/types"),
    ]);
    void opts;
    StellarWalletsKit.init({ modules: defaultModules(), network: Networks.TESTNET });
    return StellarWalletsKit;
  })());

  return {
    async connect() {
      const k = await kit();
      const { address } = await k.authModal();
      return address;
    },
    async disconnect() { await (await kit()).disconnect(); },
    async signTransaction(xdr, { networkPassphrase, address }) {
      const k = await kit();
      const { signedTxXdr } = await k.signTransaction(xdr, { networkPassphrase, address });
      return signedTxXdr;
    },
  };
}
