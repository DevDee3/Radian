import { C, DocTitle, H2, Note, P, UL } from "@/components/developer/docs";

export const metadata = { title: "Soroban contracts · Radian" };

export default function Contracts() {
  return (
    <>
      <DocTitle title="Soroban contracts" lead="Radian uses two small Stellar Testnet contracts to anchor registry metadata and verified subscription records." />
      <Note tone="warning" title="Scope and status">
        The contracts reference assets and verified records; they do not issue assets, custody funds, perform KYC/AML, or settle redemptions. They were written with soroban-sdk 30, have unit tests, and have not been independently audited.
      </Note>

      <H2 id="registry">Registry</H2>
      <P><C>radian-registry</C> stores issuer and asset metadata hashes, statuses, and application distribution authorization. It is the source used to determine whether an asset is open for distribution.</P>

      <H2 id="distribution">Distribution records</H2>
      <P><C>radian-distribution</C> records a subscription only after the backend has verified the corresponding Stellar payment. It rejects duplicate subscription IDs and payment transaction hashes and keeps aggregate totals per asset.</P>

      <H2 id="security">Design boundaries</H2>
      <UL>
        <li>Only the configured contract admin can write on-chain records.</li>
        <li>The distribution contract checks the registry before recording a subscription.</li>
        <li>The off-chain database remains the source for application display; on-chain fields appear after confirmation.</li>
        <li>Until deployment is configured, the application correctly shows assets as not anchored.</li>
      </UL>

      <H2 id="reference">Repository reference</H2>
      <P>The complete contract API, build commands, WASM artifact locations, deployment sequence, and environment-variable setup live in <C>contracts/README.md</C> and the repository root <C>README.md</C>. This page intentionally keeps only the product-level contract overview.</P>
    </>
  );
}
