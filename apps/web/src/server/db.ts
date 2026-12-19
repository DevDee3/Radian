import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { env } from "./env";

const g = globalThis as unknown as { __radianPool?: Pool };

export function poolConfig(url: string) {
  const parsed = new URL(url);
  const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const local = host === "localhost" || host === "127.0.0.1" || host === "::1";

  if (process.env.DATABASE_SSL?.toLowerCase() === "off" || local) {
    return { connectionString: url, max: 10 };
  }

  parsed.searchParams.delete("sslmode");
  return { connectionString: parsed.toString(), max: 10, ssl: { rejectUnauthorized: false } };
}

export function pool(): Pool {
  if (!g.__radianPool) {
    g.__radianPool = new Pool(poolConfig(env().DATABASE_URL));
  }
  return g.__radianPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
  return pool().query<T>(text, params);
}

export async function one<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T | null> {
  const r = await query<T>(text, params);
  return r.rows[0] ?? null;
}

export async function withTx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("begin");
    const out = await fn(c);
    await c.query("commit");
    return out;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}
