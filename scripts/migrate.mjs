// Minimal forward-only migration runner. Usage: DATABASE_URL=... node scripts/migrate.mjs
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import pg from "../apps/web/node_modules/pg/lib/index.js";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "db", "migrations");
const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL is required"); process.exit(1); }

function poolConfig(connectionString) {
  const parsed = new URL(connectionString);
  const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const local = host === "localhost" || host === "127.0.0.1" || host === "::1";

  if (process.env.DATABASE_SSL?.toLowerCase() === "off" || local) {
    return { connectionString };
  }

  parsed.searchParams.delete("sslmode");
  return { connectionString: parsed.toString(), ssl: { rejectUnauthorized: false } };
}

const client = new pg.Client(poolConfig(url));
await client.connect();
await client.query(`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`);
const done = new Set((await client.query("select name from schema_migrations")).rows.map(r => r.name));
for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) {
  if (done.has(f)) { console.log("skip   ", f); continue; }
  await client.query("begin");
  try {
    await client.query(readFileSync(join(dir, f), "utf8"));
    await client.query("insert into schema_migrations(name) values ($1)", [f]);
    await client.query("commit");
    console.log("applied", f);
  } catch (e) { await client.query("rollback"); console.error("FAILED ", f, e.message); process.exit(1); }
}
await client.end();
