// Seeds a local database with demo accounts, a labelled DEMO asset and a demo application.
// Usage (from apps/web): pnpm seed        (reads ../../.env.local)
import { registerUser } from "@/server/auth/session";
import { createIssuer } from "@/server/services/issuers";
import { createAsset } from "@/server/services/assets";
import { createApp } from "@/server/services/apps";
import { one, pool } from "@/server/db";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed demo accounts in production");

const issuerPub = process.env.RADIAN_DEMO_ISSUER_PUBLIC;
const treasury = process.env.RADIAN_DEMO_TREASURY_PUBLIC;
if (!issuerPub || !treasury) {
  console.error("Run `node scripts/setup-demo-asset.mjs --write` first (needs Stellar Testnet access) so the demo asset has real accounts.");
  process.exit(1);
}

const PASSWORD = "demo-password-123";
const existing = await one("select 1 from users where email = 'issuer@radian.demo'");
if (existing) { console.log("Already seeded."); await pool().end(); process.exit(0); }

const issuerUser = await registerUser({ email: "issuer@radian.demo", password: PASSWORD, role: "issuer", displayName: "Demo Issuer" });
await createIssuer(issuerUser.id, { name: "Radian Demo Issuer", website: "https://radian.example", description: "Demonstration issuer on Stellar Testnet. Not a real financial institution.", stellarAccount: issuerPub });
const asset = await createAsset(issuerUser.id, {
  name: "Radian Demo Treasury Note (DEMO)", symbol: "RDNDEMO", category: "Treasury", kind: "classic",
  description: "DEMO asset on Stellar Testnet. Not a real instrument: no backing, no yield, no redemption value. Exists only to demonstrate distribution infrastructure.",
  stellarAssetCode: "RDNDEMO", stellarAssetIssuer: issuerPub, network: "testnet", referenceUrl: "https://stellar.expert/explorer/testnet",
  minSubscription: "10", pricePerUnit: "1", paymentAsset: "native", treasuryAccount: treasury, distributionStatus: "active",
  eligibility: { requireDemoKyc: true, minAmount: null, allowedRegions: [] }, isDemo: true,
});
const devUser = await registerUser({ email: "developer@radian.demo", password: PASSWORD, role: "developer", displayName: "Demo Developer" });
const app = await createApp(devUser.id, { name: "Northwind Wallet (demo fintech)", description: "Example fintech embedding Radian", allowedOrigins: ["http://localhost:3000", "http://localhost:3100"], network: "testnet" });

console.log("\nSeeded. Sign in at /login with password:", PASSWORD);
console.log("  issuer@radian.demo   (issuer dashboard)\n  developer@radian.demo (developer dashboard)");
console.log("\nAsset:", asset.id);
console.log("Publishable key:", app.publishableKey);
console.log("Secret key (shown once):", app.secretKey);
await pool().end();
