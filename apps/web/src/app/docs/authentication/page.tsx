import { C, Code, DocTable, DocTitle, H2, Note, P, UL } from "@/components/developer/docs";

export default function Auth() {
  return (
    <>
      <DocTitle title="Authentication" lead="Two kinds of API keys, an origin allow-list, rate limits and a wallet proof for private investor data." />
      <H2 id="keys">API keys</H2>
      <P>Send a key as <C>Authorization: Bearer rdn_…</C>. Keys look like <C>rdn_pk_&lt;8 hex&gt;_&lt;secret&gt;</C>; the first 17 characters are the visible prefix.</P>
      <DocTable head={["", "Publishable (rdn_pk_)", "Secret (rdn_sk_)"]} rows={[
        ["Where", "Browsers and mobile web views", "Your server only"],
        ["Origin rule", <>If an <C>Origin</C> header is sent it must be in the application’s allowed origins, else <C>403</C></>, <>Rejected with <C>403</C> if any <C>Origin</C> header is present</>],
        ["Can do", "Assets, eligibility, prepare/submit/read subscriptions, investor data with a wallet proof", "Everything publishable can, plus listing all of the app’s transactions without a wallet proof"],
        ["Rate limit", "120 requests / minute / key", "600 requests / minute / key"],
      ]} />
      <P>Keys are stored only as an HMAC-SHA256 hash. You can create more keys, rotate (old key revoked immediately) or revoke from the console or API. A disabled application rejects all its keys. Invalid, revoked or unknown keys return <C>401</C>.</P>
      <H2 id="dash">Dashboard session</H2>
      <P>The console uses an httpOnly cookie (<C>radian_session</C>, 7 days, hashed server-side). Endpoints that manage apps, keys, issuers and assets require a session with the right role (<C>developer</C> or <C>issuer</C>), not an API key. Session users are limited to 300 requests/minute; unauthenticated callers to 60/minute per IP.</P>
      <H2 id="limits">Rate limits and headers</H2>
      <P>Every response carries <C>X-RateLimit-Limit</C>, <C>X-RateLimit-Remaining</C> and <C>X-Request-Id</C>. When exceeded you get <C>429</C> with <C>Retry-After</C> (seconds). CORS headers are returned only for requests from an allowed origin and allow <C>Authorization, Content-Type, X-Radian-Investor, Idempotency-Key</C>.</P>
      <H2 id="wallet">Investor wallet proof</H2>
      <P>Portfolio, an investor’s transactions and redemption requests are private. With a publishable key you must prove control of the wallet with a free signature (not a payment), sent as <C>X-Radian-Investor</C>. The flow is SEP-10 style:</P>
      <UL>
        <li><C>POST /api/v1/investors/auth/challenge</C> with the wallet returns an unsigned transaction (sequence 0, one <C>manage_data</C> op named <C>radian auth</C>, valid 5 minutes). It cannot be submitted to the network.</li>
        <li>The wallet signs it.</li>
        <li><C>POST /api/v1/investors/auth/verify</C> checks the signature and returns a token valid for one hour.</li>
        <li>Send the token as <C>X-Radian-Investor</C> on investor endpoints. It is bound to that single wallet.</li>
      </UL>
      <Code language="ts" code={`const { data: ch } = await post("/api/v1/investors/auth/challenge", { wallet });
const signedXdr = await wallet.signTransaction(ch.xdr, { networkPassphrase: ch.networkPassphrase, address });
const { data } = await post("/api/v1/investors/auth/verify", { wallet, signedXdr });
// then: headers["X-Radian-Investor"] = data.token`} />
      <Note>The SDK does all of this for you via <C>proveWallet()</C>. Secret keys are trusted server-side and skip the wallet proof.</Note>
    </>
  );
}
