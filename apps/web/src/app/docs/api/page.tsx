import { C, Code, DocTable, DocTitle, Endpoint, H2, Note, P, UL } from "@/components/developer/docs";

export const metadata = { title: "REST API reference · Radian" };

const SUB = `{
  "data": {
    "id": "6f0c…", "assetId": "…", "applicationId": "…",
    "amount": "25", "units": "25", "status": "prepared",
    "memo": "rdn:6f0c1a2b3c4d", "txHash": null, "ledger": null, "failureReason": null,
    "expiresAt": "2026-12-19T12:05:00.000Z", "verifiedAt": null,
    "delivery": { "status": "not_started", "txHash": null },
    "onChainRecordTx": null,
    "unsignedXdr": "AAAAAg…", "networkPassphrase": "Test SDF Network ; September 2015",
    "review": { "trustlineAdded": true, "assetSymbol": "RDNDEMO", "wallet": "G…" },
    "createdAt": "…"
  }
}`;

export default function ApiReference() {
  return (
    <>
      <DocTitle title="REST API reference" lead="Every endpoint under /api/v1, with the auth it needs. Base URL is your Radian deployment. All requests and responses are JSON." />

      <H2 id="conventions">Conventions</H2>
      <UL>
        <li>Success: <C>{`{ "data": … }`}</C>; lists add <C>{`"meta": { "page", "limit", "total" }`}</C>. Creation returns <C>201</C>.</li>
        <li>Paging: <C>?page=1&amp;limit=20</C>. <C>limit</C> is clamped to 1–100.</li>
        <li>Every response carries <C>X-Request-Id</C>, <C>X-RateLimit-Limit</C> and <C>X-RateLimit-Remaining</C>.</li>
        <li>Money is a decimal string with up to 7 places (<C>"25.5"</C>), never a float.</li>
        <li>Asset objects are returned with snake_case fields from the API (for example <C>min_subscription</C>); subscriptions, redemptions and eligibility results use camelCase. The SDK normalises both to camelCase.</li>
      </UL>

      <H2 id="auth">Authentication</H2>
      <DocTable head={["Caller", "How", "Used for"]} rows={[
        ["Publishable key", <><C>Authorization: Bearer rdn_pk_…</C> from a browser; the <C>Origin</C> must be in the app&apos;s allowed origins</>, "Reading assets and running the subscription flow from front-end code"],
        ["Secret key", <><C>Authorization: Bearer rdn_sk_…</C> from a server; must NOT send an <C>Origin</C> header</>, "Server-to-server reads, including asset transactions for your app"],
        ["Dashboard session", <>httpOnly cookie <C>radian_session</C> from <C>/api/auth/login</C></>, "Issuer and developer consoles"],
        ["Investor token", <><C>X-Radian-Investor</C> header from the wallet challenge flow</>, "Private holdings, transactions and redemptions with a publishable key"],
      ]} />
      <P>See <a className="text-secondary underline" href="/docs/authentication">Authentication</a> and <a className="text-secondary underline" href="/docs/security">Security model</a> for details.</P>

      <H2 id="errors">Errors and rate limits</H2>
      <Code language="json" label="Error envelope" code={`{ "error": { "code": "forbidden", "message": "…", "details": null, "requestId": "…" } }`} />
      <DocTable head={["Code", "HTTP", "Meaning"]} rows={[
        [<C key="1">bad_request</C>, "400", "Invalid JSON body, or a request the server cannot act on (for example a signed transaction that does not match the prepared one)"],
        [<C key="2">validation_failed</C>, "422", <>Body failed validation; <C>details</C> is a list of <C>{`{ path, message }`}</C></>],
        [<C key="3">unauthorized</C>, "401", "Missing, invalid or revoked credentials"],
        [<C key="4">forbidden</C>, "403", <>Wrong role or key kind, origin not allowed, or eligibility missing (<C>details.code = &quot;eligibility_required&quot;</C>)</>],
        [<C key="5">not_found</C>, "404", "Unknown resource, or an asset that is not active"],
        [<C key="6">conflict</C>, "409", "State conflict, for example an expired subscription or an already-decided redemption"],
        [<C key="7">rate_limited</C>, "429", <>Response includes <C>Retry-After</C> (seconds)</>],
        [<C key="8">upstream_error</C>, "502", "Stellar network could not be reached"],
        [<C key="9">internal_error</C>, "500", "Unexpected failure; quote the requestId when reporting"],
      ]} />
      <DocTable head={["Caller", "Limit per minute"]} rows={[
        ["Publishable key", "120"], ["Secret key", "600"], ["Signed-in dashboard user", "300"], ["Unauthenticated, per IP", "60"],
      ]} />
      <Note title="Single-instance limiter">The limiter is an in-memory token bucket (see <C>src/server/ratelimit.ts</C>). It is correct for one server instance; replace it with a shared store before running several instances.</Note>

      <H2 id="assets">Assets</H2>
      <Endpoint method="GET" path="/api/v1/assets" auth="Any API key, or a dashboard session"
        summary="Lists assets open for distribution (distribution_status = active). Filters: category, issuerId. An issuer session can pass scope=mine to list all of its own assets, including drafts."
        response={`{ "data": [ { "id": "…", "name": "Radian Demo Treasury Note (DEMO)", "symbol": "RDNDEMO", "category": "Treasury",
  "kind": "classic", "min_subscription": "10", "price_per_unit": "1", "payment_asset": "native",
  "is_demo": true, "anchored_on_chain": false, "disclaimer": "DEMO asset on Stellar Testnet. …" } ],
  "meta": { "page": 1, "limit": 20, "total": 1 } }`} />
      <Endpoint method="POST" path="/api/v1/assets" auth="Issuer session"
        summary="Registers an asset. Registration records metadata for distribution; it does not issue or back the underlying instrument. Requires an organisation first. Duplicate symbol within an issuer returns 409."
        body={`{
  "name": "…", "symbol": "ABC", "category": "…", "description": "",
  "kind": "classic",                       // or "soroban"
  "stellarAssetCode": "ABC", "stellarAssetIssuer": "G…",   // required for classic
  "contractAddress": "C…",                                  // required for soroban
  "network": "testnet", "referenceUrl": "https://…",
  "minSubscription": "10", "pricePerUnit": "1",
  "paymentAsset": "native",                // or "CODE:ISSUER"
  "treasuryAccount": "G…",
  "distributionStatus": "draft",           // draft | active | paused
  "eligibility": { "requireDemoKyc": true, "minAmount": null, "allowedRegions": [] },
  "isDemo": false
}`} />
      <Endpoint method="GET" path="/api/v1/assets/{id}" auth="Any API key, or a dashboard session"
        summary="One asset. Non-active assets are 404 except to their owning issuer." />
      <Endpoint method="PATCH" path="/api/v1/assets/{id}" auth="Issuer session (owner)"
        summary="Updates name, category, description, referenceUrl, minSubscription, pricePerUnit, distributionStatus or eligibility (all optional, at least one). Changing registered metadata recomputes the metadata hash and clears the on-chain anchor until you anchor again." />
      <Endpoint method="POST" path="/api/v1/assets/{id}/anchor" auth="Issuer session (owner)"
        summary="Writes the issuer and asset metadata hash to the Soroban registry. onchain_tx_hash is set only after the contract call is confirmed."
        errors="400 if the organisation has no Stellar account; 409 if the registry contract is not configured; 502 if the network cannot be reached." />
      <Endpoint method="POST" path="/api/v1/assets/{id}/eligibility" auth="Any API key"
        summary="Runs the SIMULATED eligibility check for a wallet. Results stay valid for 24 hours."
        body={`{ "wallet": "G…", "region": "NG", "acknowledgedDemo": true }`}
        response={`{ "data": { "id": "…", "passed": true, "simulated": true,
  "notice": "SIMULATED eligibility check for demonstration only. This is not identity verification, KYC or AML screening.",
  "reasons": [], "checkedAt": "…" } }`} />
      <Endpoint method="GET" path="/api/v1/assets/{id}/transactions" auth="Issuer session (owner), or a SECRET key"
        summary="Subscriptions for an asset. With a secret key, only your application's subscriptions are returned. Publishable keys get 403." />

      <H2 id="issuers">Issuers</H2>
      <Endpoint method="GET" path="/api/v1/issuers" auth="Any API key, or a dashboard session" summary="Lists issuers (public fields only)." />
      <Endpoint method="POST" path="/api/v1/issuers" auth="Issuer session"
        summary="Creates the signed-in user's organisation (one per account; a second returns 409)."
        body={`{ "name": "…", "website": "https://…", "description": "…", "stellarAccount": "G…" }`} />
      <Endpoint method="GET" path="/api/v1/issuers/{id}" auth="Any API key, or a dashboard session" summary="Public issuer record." />
      <Endpoint method="GET" path="/api/v1/issuers/me" auth="Issuer session" summary="The caller's organisation, or null." />
      <Endpoint method="GET" path="/api/v1/issuers/me/analytics" auth="Issuer session"
        summary="Totals (registered assets, active applications, subscriptions by outcome, redemption requests), volume by payment asset for confirmed subscriptions, and a 30-day daily series. All values are computed from stored records." />

      <H2 id="subscriptions">Subscriptions</H2>
      <P>The full flow, states and verification rules are on <a className="text-secondary underline" href="/docs/subscriptions">Subscription lifecycle</a>.</P>
      <Endpoint method="POST" path="/api/v1/subscriptions" auth="Any API key"
        summary="Prepares a subscription: builds an unsigned Stellar transaction (optional trustline, payment to the asset's treasury, text memo, 5-minute window). Requires a fresh passing eligibility check where the asset configures one, an active asset, and an amount ≥ the minimums. Send Idempotency-Key to make retries return the same subscription."
        body={`{ "assetId": "<uuid>", "wallet": "G…", "amount": "25" }`} response={SUB}
        errors="403 eligibility_required; 409 asset not open; 422 amount below minimum or too small to buy a unit; 400/502 transaction build failures." />
      <Endpoint method="GET" path="/api/v1/subscriptions" auth="Dashboard session, secret key, or publishable key + investor token"
        summary="Lists subscriptions. Issuers see subscriptions for their assets; developers see those for their applications; a secret key sees its app's; a publishable key sees only the proven wallet's." />
      <Endpoint method="GET" path="/api/v1/subscriptions/{id}" auth="Any API key of the owning application"
        summary="Returns the subscription after reconciling it against the network. This is how clients poll." />
      <Endpoint method="POST" path="/api/v1/subscriptions/{id}/submit" auth="Any API key of the owning application"
        summary="Submits the wallet-signed transaction. The signed transaction must hash to the prepared one. Repeating the call returns current state."
        body={`{ "signedXdr": "AAAAAg…" }`} errors="400 signed transaction does not match; 409 subscription expired." />

      <H2 id="investors">Investor wallet proof, portfolio, transactions</H2>
      <Endpoint method="POST" path="/api/v1/investors/auth/challenge" auth="Any API key" summary="Returns a never-submittable challenge transaction for the wallet to sign."
        body={`{ "wallet": "G…" }`} response={`{ "data": { "xdr": "AAAAAg…", "expiresAt": 1766145900, "networkPassphrase": "Test SDF Network ; September 2015" } }`} />
      <Endpoint method="POST" path="/api/v1/investors/auth/verify" auth="Any API key" summary="Verifies the signed challenge and returns a one-hour investor token."
        body={`{ "wallet": "G…", "signedXdr": "AAAAAg…" }`} response={`{ "data": { "token": "rdn_inv.G….<exp>.<hmac>", "wallet": "G…", "expiresInSeconds": 3600 } }`} />
      <Endpoint method="GET" path="/api/v1/investors/{walletOrId}/portfolio" auth="Any API key; publishable keys also need X-Radian-Investor for the same wallet"
        summary="Holdings for your application: confirmed subscriptions only, with delivered units and redemption totals. 404 for a wallet that has never been seen." />
      <Endpoint method="GET" path="/api/v1/investors/{walletOrId}/transactions" auth="Same as portfolio" summary="Paged subscriptions for the investor within your application." />

      <H2 id="redemptions">Redemptions</H2>
      <Note tone="warning" title="Intent only">A redemption request records that a holder wants to redeem. Radian does not move funds or settle. Every redemption object carries <C>settlement: &quot;not_performed_by_radian&quot;</C> and a notice.</Note>
      <Endpoint method="POST" path="/api/v1/redemptions" auth="Any API key; publishable keys need an investor token for the same wallet"
        summary="Creates a redemption request for units not already committed to another request. Units beyond the available balance return 422."
        body={`{ "assetId": "<uuid>", "wallet": "G…", "units": "5" }`} />
      <Endpoint method="GET" path="/api/v1/redemptions" auth="Issuer session, secret key, or publishable key + investor token" summary="Lists redemption requests visible to the caller." />
      <Endpoint method="PATCH" path="/api/v1/redemptions/{id}" auth="Issuer session (owner of the asset)"
        summary="Approves or rejects a requested redemption; each decision is logged. A decided redemption returns 409."
        body={`{ "decision": "approved", "note": "optional, max 500 chars" }`} />

      <H2 id="platform">Public stats</H2>
      <Endpoint method="GET" path="/api/v1/stats" auth="None (rate-limited per IP)"
        summary="Aggregate counts straight from the database: issuers, assets, active_assets, applications, subscriptions, confirmed_subscriptions, pending_subscriptions, redemption_requests (all strings). Nothing is estimated." />

      <H2 id="console">Dashboard endpoints</H2>
      <P>Used by the consoles; all need a dashboard session.</P>
      <DocTable head={["Endpoint", "Role", "Purpose"]} rows={[
        [<C key="a">POST /api/auth/register</C>, "none", <>Body <C>email, password (≥10), role (issuer|developer), displayName</C></>],
        [<C key="b">POST /api/auth/login · /logout · GET /api/auth/me</C>, "any", "Session (7 days); me returns the user and, for issuers, the organisation"],
        [<C key="c">GET, POST /api/v1/apps</C>, "developer", <>Create returns the app plus both keys once. Body: <C>name, description, allowedOrigins[], network</C></>],
        [<C key="d">GET, PATCH /api/v1/apps/{"{id}"}</C>, "developer (owner)", "PATCH: description, allowedOrigins, status (active|disabled)"],
        [<C key="e">GET, POST /api/v1/apps/{"{id}"}/keys</C>, "developer (owner)", <>Create body <C>{`{ kind: "publishable" | "secret", label }`}</C>; plaintext shown once</>],
        [<C key="f">DELETE /api/v1/apps/{"{id}"}/keys/{"{keyId}"}</C>, "developer (owner)", "Revoke"],
        [<C key="g">POST /api/v1/apps/{"{id}"}/keys/{"{keyId}"}/rotate</C>, "developer (owner)", "Revokes the old key and returns a new one of the same kind, once. Key management returns 409 while the application is disabled."],
        [<C key="h">GET /api/v1/apps/{"{id}"}/analytics · /logs</C>, "developer (owner)", "Request counts and paged request log (method, path, status, duration)"],
      ]} />
    </>
  );
}
