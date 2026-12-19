import { C, Code, DocTable, DocTitle, H2, Note, P, UL } from "@/components/developer/docs";

export const metadata = { title: "Self-hosting and deploy · Radian" };

export default function SelfHosting() {
  return (
    <>
      <DocTitle title="Self-hosting and deploy" lead="Run Radian against your own Postgres and Stellar Testnet. The Testnet steps need internet access to Stellar, so run them on your own machine." />
      <Note tone="warning" title="What was and was not verified">
        Database migrations, the API, the SDK, the UI and the Soroban contracts are covered by automated tests that run offline, including the real Horizon client against a local mock server. Steps that need the live Testnet (<C>setup-demo-asset.mjs</C>, <C>deploy-contracts.sh</C>, a real wallet signing a real payment) were written against the Stellar docs but have not been run end to end here. Run them, and check the first transactions on the explorer, before relying on them.
      </Note>

      <H2 id="req">Requirements</H2>
      <UL>
        <li>Node ≥ 22.12 and pnpm 10.</li>
        <li>PostgreSQL 14+ (Supabase works).</li>
        <li>For contracts: a Rust toolchain and the Stellar CLI.</li>
      </UL>

      <H2 id="env">Environment</H2>
      <P>Copy <C>.env.example</C> to <C>.env.local</C> in the repository root.</P>
      <DocTable head={["Variable", "Required", "Purpose"]} rows={[
        [<C key="1">DATABASE_URL</C>, "yes", "Postgres connection string"],
        [<C key="2">API_KEY_PEPPER</C>, "yes (≥16 chars)", "HMAC key for API key hashes. Generate with openssl rand -hex 32. Changing it invalidates all keys."],
        [<C key="3">SESSION_SECRET</C>, "yes (≥16 chars)", "Signs investor tokens and challenge nonces. Changing it invalidates them."],
        [<C key="4">STELLAR_HORIZON_URL · STELLAR_RPC_URL · STELLAR_NETWORK_PASSPHRASE</C>, "defaults to Testnet", "Network endpoints"],
        [<C key="5">RADIAN_DEMO_ISSUER_PUBLIC · RADIAN_DEMO_DISTRIBUTOR_SECRET · RADIAN_DEMO_TREASURY_PUBLIC</C>, "for the demo asset", "Written by setup-demo-asset.mjs. Distributor secret is server-side only."],
        [<C key="6">RADIAN_REGISTRY_CONTRACT_ID · RADIAN_DISTRIBUTION_CONTRACT_ID · RADIAN_CONTRACT_ADMIN_SECRET</C>, "for on-chain anchoring", "Written by deploy-contracts.sh. Without them, anchoring returns 409 and on-chain records are skipped."],
        [<C key="7">NEXT_PUBLIC_APP_URL · NEXT_PUBLIC_STELLAR_NETWORK</C>, "public", "Browser-visible settings"],
        [<C key="8">NEXT_PUBLIC_DEMO_RADIAN_KEY</C>, "for /demo", "A publishable key whose allowed origins include where /demo is served. Never a secret key."],
      ]} />
      <P>Never prefix a secret with <C>NEXT_PUBLIC_</C>.</P>

      <H2 id="steps">Steps</H2>
      <Code language="bash" label="1 · install and migrate" code={`pnpm install
DATABASE_URL=postgres://… pnpm db:migrate      # forward-only runner; skips applied files`} />
      <Code language="bash" label="2 · Testnet accounts and the DEMO asset (needs internet)" code={`pnpm demo:asset      # node scripts/setup-demo-asset.mjs --write`} />
      <P>This funds three new Testnet accounts with friendbot (issuer, distributor, treasury), has the distributor trust <C>RDNDEMO</C>, mints 1,000,000 <C>RDNDEMO</C> to it, prints the mint transaction link, and upserts the three demo variables into <C>.env.local</C>. The issuer secret is deliberately not saved, so supply is fixed after minting.</P>
      <Code language="bash" label="3 · contracts (needs Stellar CLI and internet)" code={`pnpm contracts:test
pnpm contracts:deploy   # bash scripts/deploy-contracts.sh`} />
      <P>The script runs the contract tests, builds, creates and funds a <C>radian-admin</C> identity if missing (override with <C>RADIAN_ADMIN_IDENTITY</C>), deploys and initialises both contracts, and writes their IDs and the admin secret to <C>.env.local</C>. Open the printed explorer links to confirm.</P>
      <Code language="bash" label="4 · seed and run" code={`pnpm db:seed    # demo accounts, labelled DEMO asset, demo application; prints its keys
pnpm dev`} />
      <P>The seed refuses to run when <C>NODE_ENV=production</C> or when the demo accounts from step 2 are missing. It creates <C>issuer@radian.demo</C> and <C>developer@radian.demo</C> with the password <C>demo-password-123</C>, for local use only. Put the printed publishable key into <C>NEXT_PUBLIC_DEMO_RADIAN_KEY</C>. The demo application allows <C>http://localhost:3000</C> and <C>http://localhost:3100</C>; add other origins in the developer console.</P>

      <H2 id="verify">Check it works on Testnet</H2>
      <UL>
        <li>Sign in as the demo issuer, open the demo asset, and anchor it on-chain (<C>{"POST /api/v1/assets/{id}/anchor"}</C>). A registry transaction hash should appear and open on the explorer.</li>
        <li>Open <C>/demo</C>, connect a funded Testnet wallet (use friendbot), complete the simulated eligibility check, subscribe, and sign. The status should move to <C>confirmed</C> only after Horizon reports the payment.</li>
        <li>Open the subscription&apos;s payment, delivery and on-chain record links on the explorer and confirm they exist.</li>
      </UL>

      <H2 id="prod">Notes for running it for others</H2>
      <UL>
        <li>Put the app behind HTTPS so the session cookie is <C>Secure</C>, and set <C>x-forwarded-for</C> correctly at your proxy, since IP rate limits read it.</li>
        <li>The rate limiter is in memory; use a shared store before scaling past one instance.</li>
        <li>Everything is Testnet. There is no mainnet configuration and the API rejects other networks.</li>
        <li>Quality checks: <C>pnpm test</C>, <C>pnpm typecheck</C>, and the contract commands on the <a className="text-secondary underline" href="/docs/contracts">contracts page</a>.</li>
      </UL>
    </>
  );
}
