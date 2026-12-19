import { C, DocTable, DocTitle, H2, Note, P, UL } from "@/components/developer/docs";

export const metadata = { title: "Security model · Radian" };

export default function Security() {
  return (
    <>
      <DocTitle title="Security model" lead="What Radian protects, how, and, just as important, what it does not do." />

      <H2 id="keys">API keys</H2>
      <UL>
        <li>Format: <C>rdn_pk_&lt;8 hex&gt;_&lt;secret&gt;</C> (publishable) and <C>rdn_sk_…</C> (secret). The secret part is 24 random bytes, base64url.</li>
        <li>Only an HMAC-SHA256 of the full key, keyed with the server&apos;s <C>API_KEY_PEPPER</C>, is stored. The plaintext is returned once, at creation or rotation, and cannot be retrieved. Key listings never select the hash.</li>
        <li>Lookup is by the public prefix; the hash comparison is constant-time.</li>
        <li>Revoke marks a key revoked immediately. Rotate revokes the old key and issues a new one of the same kind in one step.</li>
        <li>Disabling an application stops all of its keys working.</li>
      </UL>

      <H2 id="origins">Publishable vs secret keys</H2>
      <DocTable head={["", "Publishable", "Secret"]} rows={[
        ["Intended for", "Browsers and mobile web views", "Your server only"],
        ["Origin check", "A request with an Origin header must match the application's allowed origins, else 403", "A request with ANY Origin header is rejected with 403"],
        ["Rate limit", "120 / min", "600 / min"],
        ["Private investor data", "Needs a wallet-signed investor token", "Not needed (server-to-server)"],
        ["Can list an asset's transactions", "No", "Yes, for your application only"],
      ]} />
      <P>The origin allow-list is enforced by the server, not just by CORS. CORS headers are returned only for an origin on the key&apos;s allow-list. Requests without an Origin header (curl, servers) are not blocked for publishable keys: a publishable key is not a secret, which is why it can only do things that are safe for a browser to do.</P>

      <H2 id="investor">Investor wallet proof</H2>
      <UL>
        <li>The server builds a challenge transaction: source = the wallet, sequence 0 (so it can never be applied), a 5-minute time window, and one <C>manageData</C> operation named <C>radian auth</C> whose value is an HMAC nonce bound to the wallet and expiry.</li>
        <li>The wallet signs it; this costs nothing and is not submitted.</li>
        <li>The server checks source, sequence, expiry, the single operation, the nonce, and that the wallet&apos;s signature verifies over the transaction hash, then issues <C>rdn_inv.&lt;wallet&gt;.&lt;exp&gt;.&lt;hmac&gt;</C>, valid for one hour.</li>
        <li>Portfolio, transactions and redemptions with a publishable key require this token in <C>X-Radian-Investor</C> and it must match the wallet being read or acted on.</li>
        <li>Tokens are stateless HMACs under <C>SESSION_SECRET</C>; there is no server-side revoke before expiry.</li>
      </UL>

      <H2 id="sessions">Dashboard sessions and passwords</H2>
      <UL>
        <li>Passwords are hashed with scrypt (16-byte random salt, 64-byte hash) and minimum length is 10.</li>
        <li>Login failures are indistinguishable between unknown user and wrong password.</li>
        <li>A session is a random 32-byte token in an <C>httpOnly</C>, <C>SameSite=Lax</C> cookie (<C>Secure</C> in production), valid 7 days. Only its SHA-256 is stored.</li>
        <li>Role checks: issuer endpoints need the issuer role; developers can only touch applications they own; issuers can only touch their own assets and redemptions.</li>
      </UL>

      <H2 id="database">Database</H2>
      <UL>
        <li>Row Level Security is enabled on every table with no policies, so a direct database role without the privileges of the server cannot read them. All access goes through the server&apos;s connection.</li>
        <li>All queries are parameterised.</li>
        <li>Money is held as exact decimals and handled as bigint stroops in code, not floats.</li>
      </UL>

      <H2 id="chain">Chain-facing safeguards</H2>
      <UL>
        <li>Subscriptions are confirmed only from network data (see <a className="text-secondary underline" href="/docs/subscriptions">Subscription lifecycle</a>).</li>
        <li>The signed transaction must hash-match the prepared one.</li>
        <li>Contract writes use an admin key kept server-side; the distribution contract refuses assets the registry does not mark active, and refuses duplicate subscriptions or payment hashes.</li>
        <li><C>onchain_tx_hash</C> and <C>onChainRecordTx</C> are set only after the network confirmed the call.</li>
      </UL>

      <H2 id="limits">What is not provided</H2>
      <Note tone="warning" title="Be clear about these">
        <UL>
          <li><strong>Testnet only.</strong> The API rejects any network other than testnet.</li>
          <li><strong>Eligibility is simulated.</strong> It is not KYC, AML, sanctions screening or identity verification, and results say so.</li>
          <li><strong>No custody, no settlement.</strong> Radian holds no investor funds and performs no redemption settlement.</li>
          <li><strong>Registration is not issuance.</strong> A registry entry is not evidence of legal ownership, backing, redemption rights or compliance.</li>
          <li><strong>Rate limiting is per process.</strong> It resets on restart and does not coordinate across instances.</li>
          <li><strong>No external audit.</strong> The contracts have unit tests, clippy and rustfmt checks but have not been independently audited.</li>
        </UL>
      </Note>
    </>
  );
}
