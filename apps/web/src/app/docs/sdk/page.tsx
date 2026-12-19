import { C, Code, DocTable, DocTitle, H2, Note, P, UL } from "@/components/developer/docs";

export const metadata = { title: "SDK reference · Radian" };

export default function SdkRef() {
  return (
    <>
      <DocTitle title="SDK reference" lead="@radian/stellar-sdk: a typed client plus React components and hooks. Browser-safe by design." />
      <H2 id="install">Install</H2>
      <Code language="bash" code="pnpm add @radian/stellar-sdk @creit.tech/stellar-wallets-kit" />
      <P><C>react</C> and <C>react-dom</C> (≥ 18) are peer dependencies. <C>@creit.tech/stellar-wallets-kit</C> (≥ 2) is an optional peer: skip it if you pass your own wallet adapter.</P>
      <Note>The SDK is a workspace package in this repository and has not been published to npm. Install it from the monorepo (or publish it from <C>packages/sdk</C>) until it is.</Note>

      <H2 id="provider">RadianProvider</H2>
      <Code language="tsx" code={`<RadianProvider apiKey="rdn_pk_…" baseUrl="https://your-radian-host" network="testnet"
  theme={{ mode: "dark", accent: "#527BFF", radius: 12, density: "comfortable" }}>
  …
</RadianProvider>`} />
      <DocTable head={["Prop", "Type", "Notes"]} rows={[
        [<C key="a">apiKey</C>, "string", "Publishable key. The client throws if you pass an rdn_sk_ key."],
        [<C key="b">network</C>, '"testnet"', "Default and only value."],
        [<C key="c">baseUrl</C>, "string", "Your Radian deployment. Empty means same origin."],
        [<C key="d">wallet</C>, "WalletAdapter", "Custom wallet integration; defaults to the Stellar Wallets Kit adapter."],
        [<C key="e">theme</C>, "RadianTheme", "mode (dark|light), accent, radius, density (comfortable|compact). Widgets are styled through --rdn-* variables."],
        [<><C key="f">className</C>, <C key="g">style</C></>, "—", "Applied to the wrapping element."],
      ]} />
      <P><C>useRadian()</C> returns <C>{`{ client, network, address, connecting, walletError, connect, disconnect, signTransaction, ensureWalletProof }`}</C>.</P>

      <H2 id="components">Components</H2>
      <DocTable head={["Component", "Props", "Behaviour"]} rows={[
        [<C key="1">AssetExplorer</C>, "onAssetSelect?, category?, issuerId?, emptyMessage?", "Grid of assets open for distribution, with loading, error and empty states."],
        [<C key="2">AssetDetails</C>, "assetId, showSubscription? (default true), onSubscriptionComplete?", "Facts, issuer, on-chain anchoring status, disclaimer, optional subscription widget."],
        [<C key="3">SubscriptionWidget</C>, "assetId, onComplete?", "Eligibility (simulated), amount, review, wallet signature, live network status."],
        [<C key="4">PortfolioWidget</C>, "—", "Verified holdings and redemption requests; asks the wallet for the free ownership proof first."],
        [<C key="5">TransactionHistory</C>, "—", "Subscriptions with status and explorer links."],
        [<C key="6">AssetBadges</C>, "asset", "DEMO, kind and anchoring badges."],
      ]} />

      <H2 id="hooks">Hooks</H2>
      <DocTable head={["Hook", "Returns"]} rows={[
        [<C key="1">useAssets({"{ category?, issuerId? }"})</C>, "assets, total, loading, error, refetch"],
        [<C key="2">useAsset(id)</C>, "asset, loading, error, refetch"],
        [<C key="3">usePortfolio()</C>, "address, holdings, redemptions, loading, error, load(), redeem(assetId, units). A wallet with no record yields an empty portfolio, not an error."],
        [<C key="4">useTransactions()</C>, "address, items, loading, error, load()"],
        [<C key="5">useSubscription(assetId)</C>, "phase, eligibility, subscription, error, address, connect, checkEligibility({ region?, acknowledgedDemo }), prepare(amount), authorize(), reset()"],
      ]} />
      <P>Subscription phases: <C>idle</C>, <C>checking</C>, <C>preparing</C>, <C>review</C>, <C>awaiting_signature</C>, <C>submitting</C>, <C>pending</C>, <C>confirmed</C>, <C>failed</C>. <C>confirmed</C> is set only from the status Radian verified on Stellar. A wallet that declines to sign returns the flow to <C>review</C> with nothing sent.</P>
      <Code language="tsx" code={`const sub = useSubscription(assetId);
await sub.checkEligibility({ acknowledgedDemo: true });
await sub.prepare("25");   // phase: "review"
await sub.authorize();     // wallet signs → submit → poll → "confirmed" | "failed"`} />

      <H2 id="client">RadianClient</H2>
      <Code language="ts" code={`import { RadianClient } from "@radian/stellar-sdk";
const radian = new RadianClient({ apiKey: "rdn_pk_…", baseUrl: "https://your-radian-host" });`} />
      <DocTable head={["Method", "Calls"]} rows={[
        [<C key="1">listAssets({"{ category?, issuerId?, page?, limit? }"})</C>, "GET /api/v1/assets (default limit 50)"],
        [<C key="2">getAsset(id) · getIssuer(id)</C>, "GET /api/v1/assets/{id} · /api/v1/issuers/{id}"],
        [<C key="3">checkEligibility(assetId, {"{ wallet, region?, acknowledgedDemo }"})</C>, "POST …/eligibility"],
        [<C key="4">prepareSubscription({"{ assetId, wallet, amount }"}, idempotencyKey?)</C>, "POST /api/v1/subscriptions"],
        [<C key="5">submitSubscription(id, signedXdr) · getSubscription(id)</C>, "POST …/submit · GET …/{id}"],
        [<C key="6">waitForSubscription(id, {"{ intervalMs?, timeoutMs?, onUpdate?, signal? }"})</C>, "Polls until confirmed, failed or expired (defaults: 2.5 s, 240 s). Returns the last state at timeout or abort."],
        [<C key="7">proveWallet(wallet, adapter)</C>, "Challenge → wallet signature → verify; stores the one-hour investor token in memory"],
        [<C key="8">hasWalletProof(wallet) · clearWalletProof()</C>, "Token state helpers"],
        [<C key="9">getPortfolio(wallet) · listTransactions(wallet, {"{ page?, limit? }"})</C>, "Need proveWallet first"],
        [<C key="10">requestRedemption({"{ assetId, wallet, units }"}) · listRedemptions()</C>, "Need proveWallet first; intent only"],
        [<C key="11">isTerminal(sub)</C>, "Exported helper: confirmed, failed or expired"],
      ]} />
      <P>Failures throw <C>RadianError</C> with <C>code</C>, <C>message</C>, <C>status</C>, <C>details</C>, <C>requestId</C> and an <C>isEligibilityRequired</C> getter. Network failures use code <C>network_error</C> and status 0. A wallet that refuses to sign throws <C>WalletRejectedError</C> from the provider.</P>

      <H2 id="wallets">Wallet adapter</H2>
      <Code language="ts" code={`interface WalletAdapter {
  connect(): Promise<string>;               // returns the Stellar public key
  disconnect?(): Promise<void>;
  signTransaction(xdr: string, opts: { networkPassphrase: string; address: string }): Promise<string>; // signed XDR
}`} />
      <P><C>createWalletsKitAdapter()</C> implements it with Stellar Wallets Kit: the kit&apos;s <C>authModal()</C> for connecting and <C>signTransaction</C> for signing, initialised with <C>defaultModules()</C> on Testnet. The module set it loads includes WalletConnect-capable wallets, which is the route mobile users take. Varial is Freighter&apos;s new name. Whether a particular wallet appears depends on the kit version you install, so test your target wallets on a real device.</P>
      <Code language="tsx" code={`import { createWalletsKitAdapter } from "@radian/stellar-sdk";
<RadianProvider apiKey="rdn_pk_…" wallet={createWalletsKitAdapter()}>…</RadianProvider>`} />

      <H2 id="rules">Rules the SDK enforces</H2>
      <UL>
        <li>It refuses secret keys.</li>
        <li>It never treats a wallet-returned hash as success; it polls Radian for the network-verified status.</li>
        <li>Private data (portfolio, transactions, redemptions) is only requested after a wallet-signed challenge, which costs nothing and cannot be submitted to the network.</li>
        <li>The investor token lives in memory only and is cleared on disconnect.</li>
      </UL>
    </>
  );
}
