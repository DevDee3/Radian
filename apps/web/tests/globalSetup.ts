import pg from "pg";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ADMIN = process.env.TEST_ADMIN_DATABASE_URL ?? "postgres://radian:radian@localhost:5432/radian";
export const TEST_DB = "radian_test";

export default async function setup() {
  const admin = new pg.Client({ connectionString: ADMIN });
  await admin.connect();
  await admin.query(`drop database if exists ${TEST_DB} with (force)`);
  await admin.query(`create database ${TEST_DB}`);
  await admin.end();
  const url = new URL(ADMIN); url.pathname = `/${TEST_DB}`;
  const c = new pg.Client({ connectionString: url.toString() });
  await c.connect();
  const dir = join(process.cwd(), "..", "..", "db", "migrations");
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await c.query(readFileSync(join(dir, f), "utf8"));
  await c.end();
}
