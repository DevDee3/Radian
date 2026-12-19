import { beforeEach, afterAll } from "vitest";
import { Pool } from "pg";

const base = process.env.TEST_ADMIN_DATABASE_URL ?? "postgres://radian:radian@localhost:5432/radian";
const u = new URL(base); u.pathname = "/radian_test";
process.env.DATABASE_URL = u.toString();
process.env.API_KEY_PEPPER = "test-pepper-0123456789abcdef";
process.env.SESSION_SECRET = "test-session-secret-0123456789abcdef";
process.env.STELLAR_NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
beforeEach(async () => {
  await pool.query("truncate users, sessions, issuers, assets, applications, api_keys, investors, eligibility_checks, subscriptions, redemptions, redemption_events, api_logs, audit_events restart identity cascade");
  const { resetRateLimits } = await import("@/server/ratelimit");
  resetRateLimits();
});
afterAll(async () => { await pool.end(); });
