import { C, Code, DocTable, DocTitle, H2, Note, P, UL } from "@/components/developer/docs";

export const metadata = { title: "Subscription lifecycle · Radian" };

export default function Subscriptions() {
  return (
    <>
      <DocTitle title="Subscription lifecycle" lead="How an investor's payment becomes a confirmed subscription, and why only the Stellar network can confirm it." />
      <Note tone="warning" title="Testnet and simulated pieces">Everything runs on Stellar Testnet. The eligibility step is simulated. The payment is a real Testnet transaction, but its asset has no real-world value.</Note>

      <H2 id="states">States</H2>
      <Code language="text" label="State machine" code={`prepared ──submit──▶ submitted ──▶ pending ──▶ confirmed
   │                      │             └────────▶ failed
   └──window elapsed─▶ expired          (never appears on-network before the window closes,
                                         or the on-chain transaction does not match)`} />
      <DocTable head={["Status", "Meaning"]} rows={[
        [<C key="1">prepared</C>, "An unsigned transaction was built and is waiting for the wallet to sign. unsignedXdr and networkPassphrase are only returned in this state."],
        [<C key="2">submitted</C>, "One request has claimed the submit (atomic claim, so concurrent submits cannot both go through)."],
        [<C key="3">pending</C>, "The transaction was accepted by the network and its hash is stored; verification is in progress."],
        [<C key="4">confirmed</C>, "The network reported the transaction successful and it matched every check below."],
        [<C key="5">failed</C>, <>Rejected by the network, did not match, or never appeared in time. <C>failureReason</C> says which.</>],
        [<C key="6">expired</C>, "Not submitted before expiresAt plus a 90-second grace period."],
      ]} />

      <H2 id="steps">Steps</H2>
      <UL>
        <li><strong>Eligibility.</strong> <C>POST /api/v1/assets/{"{id}"}/eligibility</C>. Where an asset requires it, a passing check from the last 24 hours must exist before preparing. The result is flagged <C>simulated: true</C>.</li>
        <li><strong>Prepare.</strong> <C>POST /api/v1/subscriptions</C> with <C>assetId</C>, <C>wallet</C>, <C>amount</C>. Radian builds a transaction from the investor account containing an optional <C>changeTrust</C> (when the asset is a classic asset to be received), a <C>payment</C> to the asset&apos;s treasury in its payment asset, and a text memo <C>rdn:&lt;12 hex&gt;</C>. It is valid for 5 minutes. <C>units</C> = amount ÷ price per unit; an amount too small for a unit is rejected.</li>
        <li><strong>Authorize.</strong> The wallet signs the exact XDR returned. Radian never holds the investor&apos;s key.</li>
        <li><strong>Submit.</strong> <C>POST /api/v1/subscriptions/{"{id}"}/submit</C> with <C>signedXdr</C>. The signed transaction must hash to the prepared transaction and carry at least one signature, otherwise 400.</li>
        <li><strong>Poll.</strong> <C>GET /api/v1/subscriptions/{"{id}"}</C>. Each read reconciles against the network. The SDK&apos;s <C>waitForSubscription</C> does this for you.</li>
      </UL>

      <H2 id="verification">What &quot;confirmed&quot; requires</H2>
      <P>Radian moves a subscription to <C>confirmed</C> only from what Horizon reports for the stored hash. A hash returned by a wallet or a client proves nothing. The transaction must satisfy all of:</P>
      <UL>
        <li>the network marks it successful;</li>
        <li>its source account is the subscribing wallet;</li>
        <li>its memo equals the subscription&apos;s memo;</li>
        <li>it contains a payment to the asset&apos;s treasury, in the asset&apos;s payment asset (native or <C>CODE:ISSUER</C>), for at least the expected amount.</li>
      </UL>
      <P>If the network is unreachable during a read, the subscription stays <C>pending</C>. If a pending transaction never shows up before its window closes, it becomes <C>failed</C>.</P>

      <H2 id="after">After confirmation</H2>
      <UL>
        <li><strong>Delivery</strong> (<C>delivery.status</C>: <C>not_started</C>, <C>delivered</C>, <C>failed</C>). For labelled demo classic assets, a server-held distributor key sends the units to the investor, only when that key is configured. Non-demo assets are never auto-delivered.</li>
        <li><strong>On-chain record</strong> (<C>onChainRecordTx</C>). When the distribution contract is configured, the verified subscription is written to it. This is retried on later reads and does not affect confirmation.</li>
      </UL>

      <H2 id="idempotency">Idempotency and retries</H2>
      <UL>
        <li>Send <C>Idempotency-Key</C> on prepare. The same key for the same application returns the existing subscription instead of creating another.</li>
        <li>Submitting a subscription that is no longer <C>prepared</C> returns its current reconciled state; it never submits twice.</li>
        <li>If the network cannot be reached during submit, the row returns to <C>prepared</C> so the same signed transaction can be retried.</li>
      </UL>

      <H2 id="example">Example with fetch</H2>
      <Code language="ts" code={`const h = { Authorization: "Bearer rdn_pk_…", "Content-Type": "application/json" };

await fetch(\`\${BASE}/api/v1/assets/\${assetId}/eligibility\`, { method: "POST", headers: h,
  body: JSON.stringify({ wallet, acknowledgedDemo: true }) });

const { data: sub } = await (await fetch(\`\${BASE}/api/v1/subscriptions\`, { method: "POST",
  headers: { ...h, "Idempotency-Key": crypto.randomUUID() },
  body: JSON.stringify({ assetId, wallet, amount: "25" }) })).json();

const signedXdr = await wallet.signTransaction(sub.unsignedXdr, { networkPassphrase: sub.networkPassphrase });
await fetch(\`\${BASE}/api/v1/subscriptions/\${sub.id}/submit\`, { method: "POST", headers: h, body: JSON.stringify({ signedXdr }) });
// then poll GET /api/v1/subscriptions/{id} until status is confirmed, failed or expired`} />

      <H2 id="redemption">Redemptions</H2>
      <P>Holders can request redemption of confirmed units. The status goes <C>requested</C> → <C>approved</C> or <C>rejected</C> by the issuer. This records intent only; Radian performs no settlement.</P>
    </>
  );
}
