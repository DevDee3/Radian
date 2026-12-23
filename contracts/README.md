# Radian Soroban contracts

Radian uses two Soroban contracts on Stellar Testnet:

- `radian-registry` stores issuer and asset metadata hashes, statuses, and distribution authorization.
- `radian-distribution` stores subscription records after the backend has verified the corresponding Stellar payment.

These contracts reference assets and verified records. They do not issue assets, custody funds, perform KYC/AML, or settle redemptions. They are testnet software and have not been independently audited.

## Requirements

- Rust 1.84 or newer
- `wasm32v1-none` Rust target
- Stellar CLI

On Windows, install the CLI with:

```powershell
winget install --id Stellar.StellarCLI
```

Verify both tools:

```powershell
stellar --version
rustc --version
```

## Test and lint

Run these from the repository root:

```powershell
cargo test --manifest-path contracts/Cargo.toml
cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings
cargo fmt --manifest-path contracts/Cargo.toml --check
```

## Build the WASM files

From the `contracts` directory:

```powershell
cd contracts
rustup target add wasm32v1-none
stellar contract build --locked
```

The optimized files will be written to:

```text
contracts/target/wasm32v1-none/release/radian_registry.wasm
contracts/target/wasm32v1-none/release/radian_distribution.wasm
```

`target/` is ignored by Git. The GitHub Actions workflow also builds these files on every push and uploads them as a `radian-contracts-wasm-<commit>` artifact. Download and extract that artifact into the path above if you do not want to build locally.

## Deploy to Stellar Testnet

Deployment requires a funded Testnet identity. The identity is stored by Stellar CLI globally, so these commands can run from any directory:

```powershell
stellar keys generate radian-admin --network testnet --fund
stellar keys address radian-admin
```

Save the returned `G...` address as `ADMIN_ADDRESS`. Deploy and initialize the registry first:

```powershell
stellar contract deploy --wasm .\contracts\target\wasm32v1-none\release\radian_registry.wasm --source-account radian-admin --network testnet
stellar contract invoke --id REGISTRY_CONTRACT_ID --source-account radian-admin --network testnet -- initialize --admin_addr ADMIN_ADDRESS
```

Then deploy and initialize distribution with the registry address:

```powershell
stellar contract deploy --wasm .\contracts\target\wasm32v1-none\release\radian_distribution.wasm --source-account radian-admin --network testnet
stellar contract invoke --id DISTRIBUTION_CONTRACT_ID --source-account radian-admin --network testnet -- initialize --admin_addr ADMIN_ADDRESS --registry REGISTRY_CONTRACT_ID
```

Replace the placeholder values with the IDs returned by the deploy commands. The IDs begin with `C`; account addresses begin with `G`.

The repository also includes an automated deployment script for a local machine with Bash, Rust, and Stellar CLI:

```bash
pnpm contracts:deploy
```

It tests and builds the contracts, creates/funds `radian-admin` when needed, deploys and initializes both contracts, and writes the resulting values to the root `.env.local`.

## Environment values

After deployment, the application needs these server-only values in the root `.env.local`:

```env
RADIAN_REGISTRY_CONTRACT_ID=C...
RADIAN_DISTRIBUTION_CONTRACT_ID=C...
RADIAN_CONTRACT_ADMIN_SECRET=S...
```

Retrieve the admin secret locally with:

```powershell
stellar keys secret radian-admin
```

Never commit the secret, put it in a `NEXT_PUBLIC_` variable, or print it in CI logs. Contract IDs are network-specific: Testnet IDs cannot be reused for Mainnet.

## Contract reference

The in-app [Soroban contracts documentation](/docs/contracts) describes the public functions, authorization rules, errors, events, and design notes. The Rust source and tests in this directory are the authoritative implementation.
