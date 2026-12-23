import { DocTitle, H2, Note, P, UL } from "@/components/developer/docs";

export const metadata = { title: "Self-hosting and deploy · Radian" };

export default function SelfHosting() {
  return (
    <>
      <DocTitle title="Self-hosting and deploy" lead="Run Radian against your own Postgres database and Stellar Testnet deployment." />
      <Note tone="warning" title="Testnet only">
        Radian is currently configured for Stellar Testnet. Demo assets are labelled, eligibility is simulated, and redemption requests record intent without moving funds.
      </Note>

      <H2 id="overview">What you need</H2>
      <UL>
        <li>Node 22.12+, pnpm 10, and PostgreSQL 14+.</li>
        <li>A root <code>.env.local</code> containing database, server secret, Stellar, and public demo settings.</li>
        <li>Stellar CLI and Rust only when building or deploying the Soroban contracts.</li>
      </UL>

      <H2 id="flow">Deployment flow</H2>
      <P>The repository quick start covers installation, migrations, seeding, and the development server. The contract deployment guide covers WASM artifacts, Testnet identities, contract initialization, and the environment values written after deployment.</P>
      <UL>
        <li>Configure Postgres and server secrets.</li>
        <li>Run database migrations, then seed the local demo data.</li>
        <li>Fund the Testnet demo accounts and deploy the Soroban contracts when on-chain anchoring is needed.</li>
        <li>Set the publishable demo key and restart the app.</li>
      </UL>

      <H2 id="verification">Before relying on a deployment</H2>
      <UL>
        <li>Confirm the database migration completes and the seeded accounts can sign in.</li>
        <li>Open the printed Testnet explorer links for both contracts and verify their initialization transactions.</li>
        <li>Anchor a demo asset, complete a Testnet subscription, and confirm the payment and on-chain record links.</li>
      </UL>

      <P>For exact commands and the complete environment-variable reference, use the repository root <code>README.md</code> and <code>contracts/README.md</code>.</P>
    </>
  );
}
