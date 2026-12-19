# @radian/stellar-sdk

Embed tokenized-asset distribution on Stellar in any fintech app: a typed API client plus React widgets that
handle asset discovery, simulated eligibility, wallet authorisation, **network-verified** subscription status,
portfolio and redemption requests.

> Radian is infrastructure. It does not issue assets, hold funds or provide real KYC. Demo assets are labelled
> as such, eligibility checks are simulated, and redemption requests record intent only.

## Install

```bash
pnpm add @radian/stellar-sdk @creit.tech/stellar-wallets-kit
```

`react >= 18` is a peer dependency. `@creit.tech/stellar-wallets-kit` (Varial/Freighter, xBull, Lobstr,
WalletConnect for mobile, ...) is an optional peer: omit it if you pass your own wallet adapter.

## Quickstart

```tsx
"use client";
import { RadianProvider, AssetExplorer } from "@radian/stellar-sdk";

export default function InvestmentPage() {
  return (
    <RadianProvider
      apiKey={process.env.NEXT_PUBLIC_RADIAN_KEY!}   // publishable key: rdn_pk_...
      baseUrl={process.env.NEXT_PUBLIC_RADIAN_URL}    // your Radian deployment
      network="testnet"
    >
      <AssetExplorer onAssetSelect={(asset) => console.log(asset)} />
    </RadianProvider>
  );
}
```

Add your site's origin (e.g. `https://app.example.com`) to the application's **allowed origins** in the
Radian developer dashboard. Publishable keys are rejected from other browser origins.

## Components

| Component | What it does |
|---|---|
| `<RadianProvider>` | Auth, network, wallet state, theming. Wrap your page once. |
| `<AssetExplorer>` | Grid of distributable assets. Props: `onAssetSelect`, `category`, `issuerId`, `emptyMessage`. |
| `<AssetDetails assetId>` | Asset facts, issuer, on-chain anchoring status, disclaimers, optional subscription widget. |
| `<SubscriptionWidget assetId>` | Simulated eligibility, amount, review, wallet signature, live network status. |
| `<PortfolioWidget>` | Verified holdings and redemption requests (asks the wallet for a free ownership proof). |
| `<TransactionHistory>` | Subscriptions with status and Stellar explorer links. |

## Hooks

`useRadian()`, `useAssets()`, `useAsset(id)`, `usePortfolio()`, `useSubscription(assetId)`, `useTransactions()`.

```tsx
const sub = useSubscription(assetId);
await sub.checkEligibility({ acknowledgedDemo: true });
await sub.prepare("25");   // phase: "review"
await sub.authorize();     // wallet signs -> submit -> polls -> "confirmed" | "failed"
```

`phase === "confirmed"` is derived **only** from the status Radian verified on the Stellar network. A hash
returned by a wallet never marks anything successful.

## Theming

```tsx
<RadianProvider theme={{ mode: "light", accent: "#0A7CFF", radius: 14, density: "compact" }} ... />
```
Or override CSS variables (`--rdn-primary`, `--rdn-surface`, `--rdn-border`, ...) on any ancestor.

## Custom wallets

```ts
import type { WalletAdapter } from "@radian/stellar-sdk";
const wallet: WalletAdapter = {
  connect: async () => publicKey,
  signTransaction: async (xdr, { networkPassphrase, address }) => signedXdr,
};
<RadianProvider wallet={wallet} ... />
```

## Without React

```ts
import { RadianClient } from "@radian/stellar-sdk";
const radian = new RadianClient({ apiKey: "rdn_pk_...", baseUrl: "https://your-radian.example" });
const { data: assets } = await radian.listAssets();
```

## Security notes

- Use **publishable** keys (`rdn_pk_`) in browsers. The client throws if given a secret key (`rdn_sk_`).
- Secret keys are for your server only; Radian rejects them from browser origins.
- Private data (portfolio, redemptions) requires a wallet-signed challenge. It is a free signature, not a transaction.
