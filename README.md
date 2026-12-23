# Radian

Distribution infrastructure for tokenized assets on Stellar. Issuers register assets, fintech apps discover and distribute them through one REST API or the `@radian/stellar-sdk` package, and Soroban contracts anchor registrations and verified subscriptions.

Built for **Stellar Hacks: Full Orbit**. Testnet only.

## What is real, and what is not

| Real | Simulated / out of scope |
| --- | --- |
| Subscriptions are real Stellar transactions. A subscription is `confirmed` only after Radian reads it from Horizon and checks source, memo, destination, asset and amount. | Eligibility is a **simulation**, not KYC or AML. |
| Asset registrations can be anchored on a Soroban registry; confirmed subscriptions are recorded on a Soroban distribution contract. | Redemptions record **intent only**. Radian never settles or moves funds. |
| API keys are HMAC-hashed, shown once, origin-bound (publishable) or browser-refused (secret). | Registering an asset does not issue or back it. `RDNDEMO` is a labelled testnet demo asset. |

The UI shows "not anchored" / "unverified" until real transaction hashes exist. Nothing is mocked into looking confirmed.

## Layout

```
apps/web            Next.js 16 app: landing, issuer + developer dashboards, /demo, /playground, /docs, REST API
packages/sdk        @radian/stellar-sdk: typed client, React widgets/hooks, Stellar Wallets Kit adapter
contracts           Soroban: radian-registry, radian-distribution (Rust)
examples/fintech-app  Standalone Next.js app embedding the SDK
db/migrations       Postgres schema (RLS enabled on every table)
scripts             migrate, demo-asset setup, contract deploy
```

More focused documentation:

- [`contracts/README.md`](contracts/README.md): build, test, download, deploy and configure the Soroban contracts.
- [`packages/sdk/README.md`](packages/sdk/README.md): embed Radian in a fintech application.
- [`/docs/self-hosting`](apps/web/src/app/docs/self-hosting/page.tsx): in-product self-hosting and Testnet walkthrough.
- [`/docs/contracts`](apps/web/src/app/docs/contracts/page.tsx): contract functions, authorization, errors and events.

## Run it

Requirements: Node 22.12+, pnpm 10, Postgres 14+. Rust + the Stellar CLI are needed only for the contracts.

```bash
pnpm install
cp .env.example .env.local        # Windows: Copy-Item .env.example .env.local
# fill API_KEY_PEPPER and SESSION_SECRET: openssl rand -hex 32
pnpm db:migrate
pnpm db:seed                      # demo issuer + developer accounts and a publishable key
pnpm dev                          # http://localhost:3000
```

`DATABASE_URL` is loaded from the root `.env.local` by both migration and seed commands. Remote Postgres hosts automatically use TLS; local hosts remain non-SSL. The seed step requires the demo Stellar account values created by `pnpm demo:asset`.

Put the printed publishable key in `NEXT_PUBLIC_DEMO_RADIAN_KEY` and add `http://localhost:3000` to that app's allowed origins. Mobile wallets connect through WalletConnect via Stellar Wallets Kit.

### Go live on Testnet (run these on your own machine)

These steps need network access to Stellar Testnet and were **not** executed in the build sandbox.

```bash
pnpm demo:asset          # friendbot-funds issuer/distributor/treasury, mints RDNDEMO, writes .env.local
pnpm contracts:deploy    # cargo test, build, deploy + initialise both contracts, writes IDs to .env.local
```

If you are using WASM files built by GitHub Actions instead, download the workflow artifact and follow [`contracts/README.md`](contracts/README.md#deploy-to-stellar-testnet). Building WASM alone does not create contract IDs; deployment and initialization do.

Then restart, sign in as the demo issuer, open **Distribution** and press **Anchor on Soroban**, and subscribe from `/demo` with a Testnet wallet. Full detail is at `/docs/self-hosting`.

### Contract build artifacts

Every push runs [the contract workflow](.github/workflows/contracts-wasm.yml), tests both Soroban contracts, builds their optimized `.wasm` files and uploads them to the workflow run as `radian-contracts-wasm-<commit>`. The build does not create `RADIAN_REGISTRY_CONTRACT_ID` or `RADIAN_DISTRIBUTION_CONTRACT_ID`: those values are network-specific and are written by `pnpm contracts:deploy` after the WASM is deployed and initialized on Stellar Testnet.

## Checks

```bash
pnpm typecheck && pnpm test                  # web (33 tests incl. a mock-Horizon gateway test) + sdk (11)
pnpm contracts:test                          # 17 Soroban tests
cargo clippy --manifest-path contracts/Cargo.toml --all-targets -- -D warnings
cargo fmt --manifest-path contracts/Cargo.toml --check
```

## License

Radian is licensed under the [MIT License](LICENSE).

## Design

Navy and electric-blue institutional palette per the build specification. The identity is the radian itself: the logo is a registry ring with three orbiting nodes, and landing sections are labelled with angles (θ = 0, π/6, π/3 …) around the circle.
