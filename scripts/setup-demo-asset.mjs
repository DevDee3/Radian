// Creates the Testnet accounts and the explicitly-labelled DEMO asset (RDNDEMO) used by the demo flow.
// Network access to Stellar Testnet + friendbot is required: run this on your own machine.
//   node scripts/setup-demo-asset.mjs            # prints env lines
//   node scripts/setup-demo-asset.mjs --write    # also upserts them into .env.local
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "apps/web/package.json"));
const { Asset, BASE_FEE, Horizon, Keypair, Networks, Operation, TransactionBuilder } = require("@stellar/stellar-sdk");

const HORIZON = process.env.STELLAR_HORIZON_URL ?? "https://horizon-testnet.stellar.org";
const FRIENDBOT = process.env.STELLAR_FRIENDBOT_URL ?? "https://friendbot.stellar.org";
const CODE = "RDNDEMO";
const server = new Horizon.Server(HORIZON);

async function fund(pub) {
  const r = await fetch(`${FRIENDBOT}?addr=${encodeURIComponent(pub)}`);
  if (!r.ok && r.status !== 400) throw new Error(`friendbot failed for ${pub}: ${r.status}`); // 400 = already funded
}
async function submit(source, ops) {
  const acct = await server.loadAccount(source.publicKey());
  const b = new TransactionBuilder(acct, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET }).setTimeout(60);
  ops.forEach(o => b.addOperation(o));
  const tx = b.build(); tx.sign(source);
  return server.submitTransaction(tx);
}

const issuer = Keypair.random(), distributor = Keypair.random(), treasury = Keypair.random();
console.log("Funding 3 testnet accounts via friendbot...");
await Promise.all([issuer, distributor, treasury].map(k => fund(k.publicKey())));

const asset = new Asset(CODE, issuer.publicKey());
console.log("Distributor trusts the demo asset...");
await submit(distributor, [Operation.changeTrust({ asset })]);
console.log("Issuer mints 1,000,000 RDNDEMO to the distributor...");
const res = await submit(issuer, [Operation.payment({ destination: distributor.publicKey(), asset, amount: "1000000" })]);

const lines = {
  RADIAN_DEMO_ISSUER_PUBLIC: issuer.publicKey(),
  RADIAN_DEMO_DISTRIBUTOR_SECRET: distributor.secret(),
  RADIAN_DEMO_TREASURY_PUBLIC: treasury.publicKey(),
};
console.log("\nDEMO asset ready:", `${CODE}:${issuer.publicKey()}`, "mint tx:", res.hash);
console.log("https://stellar.expert/explorer/testnet/tx/" + res.hash);
for (const [k, v] of Object.entries(lines)) console.log(`${k}=${v}`);

if (process.argv.includes("--write")) {
  const file = join(root, ".env.local");
  let text = existsSync(file) ? readFileSync(file, "utf8") : "";
  for (const [k, v] of Object.entries(lines)) {
    text = text.split("\n").filter(l => !l.startsWith(k + "=")).join("\n").trimEnd() + `\n${k}=${v}\n`;
  }
  writeFileSync(file, text);
  console.log("\nWritten to .env.local (git-ignored). The issuer secret is intentionally NOT saved: the asset supply is fixed once minted.");
}
