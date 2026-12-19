import { C, Code, DocTable, DocTitle, H2, Note, P, UL } from "@/components/developer/docs";

export const metadata = { title: "Soroban contracts · Radian" };

export default function Contracts() {
  return (
    <>
      <DocTitle title="Soroban contracts" lead="Two small contracts anchor registry metadata and verified subscription records on Stellar Testnet. They reference assets; they never hold or move them." />
      <Note tone="warning" title="Scope">A registry entry is not issuance, backing or proof of compliance. The contracts were written for soroban-sdk 30 with unit tests, clippy and rustfmt. They have not been independently audited, and deployment to Testnet is something you run yourself (see <a className="text-secondary underline" href="/docs/self-hosting">self-hosting</a>). Until you do, the app shows assets as not anchored.</Note>

      <H2 id="registry">radian-registry</H2>
      <P>An index of issuers and assets. IDs are 16-byte UUIDs from the Radian database; metadata is committed as a 32-byte SHA-256 hash so the off-chain record can be checked against the chain. Status values: <C>0</C> draft, <C>1</C> active, <C>2</C> paused.</P>
      <DocTable head={["Function", "Who may call", "What it does"]} rows={[
        [<C key="1">initialize(admin_addr)</C>, "admin (once)", "Sets the admin. A second call fails with AlreadyInitialized."],
        [<C key="2">transfer_admin(new_admin)</C>, "current and new admin", "Hands over the admin role."],
        [<C key="3">register_issuer(issuer_id, owner, metadata_hash)</C>, "admin", "Upsert; first insert increments the issuer count."],
        [<C key="4">register_asset(asset_id, issuer_id, reference, metadata_hash)</C>, "admin", "Upsert; new assets start as draft, re-registering keeps the status. reference is CODE:ISSUER or a C… address; empty is rejected; the issuer must exist and must match on re-registration."],
        [<C key="5">update_metadata(caller, asset_id, metadata_hash)</C>, "admin or the issuer's owner", "Replaces the hash."],
        [<C key="6">set_status(caller, asset_id, status)</C>, "admin or the issuer's owner", "Status above 2 is rejected."],
        [<C key="7">authorize_distribution(caller, asset_id, app_id, allowed)</C>, "admin or the issuer's owner", "Allow or revoke an application for an asset."],
        [<C key="8">get_issuer · get_asset · is_distributable · is_authorized · issuer_count · asset_count · admin</C>, "anyone", "Reads. is_distributable is true only for status active; unknown assets return false."],
      ]} />
      <DocTable head={["Error", "Code"]} rows={[
        ["AlreadyInitialized", "1"], ["NotInitialized", "2"], ["Unauthorized", "3"], ["IssuerNotFound", "4"],
        ["AssetNotFound", "5"], ["InvalidStatus", "6"], ["EmptyReference", "7"], ["IssuerMismatch", "8"],
      ]} />
      <P>Events: <C>issuer_registered</C>, <C>asset_registered</C>, <C>metadata_updated</C>, <C>status_changed</C>, <C>distribution_authorized</C>, <C>admin_changed</C>.</P>

      <H2 id="distribution">radian-distribution</H2>
      <P>Records that a subscription&apos;s Stellar payment was verified. Only the admin key can write, and the backend calls it only after the network confirmed the payment.</P>
      <DocTable head={["Function", "Who may call", "What it does"]} rows={[
        [<C key="1">initialize(admin_addr, registry)</C>, "admin (once)", "Stores the admin and the registry contract address."],
        [<C key="2">record_subscription(subscription_id, asset_id, investor, amount, payment_tx)</C>, "admin", "Requires amount > 0 (stroops), asks the registry whether the asset is distributable, and refuses a repeated subscription id or a repeated payment transaction hash. Updates per-asset count and volume."],
        [<C key="3">get_subscription(subscription_id)</C>, "anyone", "Returns the record."],
        [<C key="4">totals_for_asset(asset_id)</C>, "anyone", "{ count, volume }; zeros for an asset with no records."],
        [<C key="5">admin()</C>, "anyone", "Returns the admin."],
      ]} />
      <DocTable head={["Error", "Code"]} rows={[
        ["AlreadyInitialized", "1"], ["NotInitialized", "2"], ["InvalidAmount", "3"],
        ["AssetNotDistributable", "4"], ["DuplicateSubscription", "5"], ["SubscriptionNotFound", "6"],
      ]} />
      <P>Event: <C>subscription_recorded</C>.</P>

      <H2 id="design">Design notes</H2>
      <UL>
        <li>The distribution contract talks to the registry through a minimal <C>#[contractclient]</C> interface, so the registry crate is not linked into its wasm.</li>
        <li>Persistent entries have their TTL extended to 90 days when it drops under 30 days (17,280 ledgers per day assumed).</li>
        <li>The off-chain database remains the source for display; on-chain fields only appear after the contract call was confirmed.</li>
      </UL>

      <H2 id="test">Test locally</H2>
      <Code language="bash" code={`cargo test --manifest-path contracts/Cargo.toml
cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings
cargo fmt --manifest-path contracts/Cargo.toml --check`} />
    </>
  );
}
