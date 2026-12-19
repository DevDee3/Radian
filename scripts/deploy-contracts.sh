#!/usr/bin/env bash
# Builds, deploys and initialises the Radian Soroban contracts on Stellar Testnet.
# Requires: Stellar CLI (https://developers.stellar.org/docs/tools/cli/stellar-cli) and a Rust toolchain
# with the wasm target that `stellar contract build` asks for.
# NOTE: this script needs network access to Stellar Testnet. Run it on your own machine.
set -euo pipefail
cd "$(dirname "$0")/../contracts"

IDENTITY="${RADIAN_ADMIN_IDENTITY:-radian-admin}"
NETWORK="${STELLAR_NETWORK:-testnet}"
ENV_FILE="${ENV_FILE:-../.env.local}"

command -v stellar >/dev/null || { echo "stellar CLI not found. Install: https://developers.stellar.org/docs/tools/cli/stellar-cli"; exit 1; }

echo "==> Running contract tests first (we never deploy untested contracts)"
cargo test --quiet

echo "==> Building wasm"
stellar contract build

if ! stellar keys address "$IDENTITY" >/dev/null 2>&1; then
  echo "==> Creating and funding identity '$IDENTITY' on $NETWORK"
  stellar keys generate "$IDENTITY" --network "$NETWORK" --fund
fi
ADMIN_ADDR="$(stellar keys address "$IDENTITY")"
echo "    admin: $ADMIN_ADDR"

wasm() { ls target/wasm32*/release/"$1".wasm | head -n1; }

echo "==> Deploying registry"
REGISTRY_ID="$(stellar contract deploy --wasm "$(wasm radian_registry)" --source-account "$IDENTITY" --network "$NETWORK" --alias radian_registry | tail -n1)"
echo "    registry: $REGISTRY_ID"
stellar contract invoke --id "$REGISTRY_ID" --source-account "$IDENTITY" --network "$NETWORK" -- initialize --admin_addr "$ADMIN_ADDR"

echo "==> Deploying distribution tracker"
DIST_ID="$(stellar contract deploy --wasm "$(wasm radian_distribution)" --source-account "$IDENTITY" --network "$NETWORK" --alias radian_distribution | tail -n1)"
echo "    distribution: $DIST_ID"
stellar contract invoke --id "$DIST_ID" --source-account "$IDENTITY" --network "$NETWORK" -- initialize --admin_addr "$ADMIN_ADDR" --registry "$REGISTRY_ID"

touch "$ENV_FILE"
upsert() { grep -v "^$1=" "$ENV_FILE" > "$ENV_FILE.tmp" || true; echo "$1=$2" >> "$ENV_FILE.tmp"; mv "$ENV_FILE.tmp" "$ENV_FILE"; }
upsert RADIAN_REGISTRY_CONTRACT_ID "$REGISTRY_ID"
upsert RADIAN_DISTRIBUTION_CONTRACT_ID "$DIST_ID"
upsert RADIAN_CONTRACT_ADMIN_SECRET "$(stellar keys secret "$IDENTITY")"

echo
echo "Done. Contract IDs and the admin key were written to $ENV_FILE (git-ignored)."
echo "Explorer: https://stellar.expert/explorer/testnet/contract/$REGISTRY_ID"
echo "Explorer: https://stellar.expert/explorer/testnet/contract/$DIST_ID"
