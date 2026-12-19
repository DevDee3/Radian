import { randomBytes } from "node:crypto";
import { env } from "../env";
import { hmacHex, safeEqualHex, randomToken } from "../crypto";
import { one, query } from "../db";
import { ApiError, notFound } from "../errors";

export type KeyKind = "publishable" | "secret";
export interface AppRow { id: string; owner_user_id: string; name: string; description: string; allowed_origins: string[]; network: string; status: string; created_at: string }
export interface KeyRow { id: string; application_id: string; kind: KeyKind; prefix: string; key_hash: string; label: string; status: "active" | "revoked"; created_at: string; last_used_at: string | null; revoked_at: string | null }

const TAG: Record<KeyKind, string> = { publishable: "pk", secret: "sk" };

export function parseKeyPrefix(key: string): { prefix: string; kind: KeyKind } | null {
  const m = /^rdn_(pk|sk)_([a-f0-9]{8})_[A-Za-z0-9_-]{32,}$/.exec(key);
  if (!m) return null;
  return { prefix: `rdn_${m[1]}_${m[2]}`, kind: m[1] === "pk" ? "publishable" : "secret" };
}

/** Returns the plaintext key ONCE. Only an HMAC of it is persisted. */
export async function createKey(applicationId: string, kind: KeyKind, label = "", rotatedFrom?: string, db?: { query: (t: string, p: unknown[]) => Promise<{ rows: unknown[] }> }) {
  const prefix = `rdn_${TAG[kind]}_${randomBytes(4).toString("hex")}`;
  const key = `${prefix}_${randomToken(24)}`;
  const sql = `insert into api_keys(application_id, kind, prefix, key_hash, label, rotated_from) values ($1,$2,$3,$4,$5,$6) returning *`;
  const params = [applicationId, kind, prefix, hmacHex(env().API_KEY_PEPPER, key), label, rotatedFrom ?? null];
  const row = db ? ((await db.query(sql, params)).rows[0] as KeyRow) : await one<KeyRow>(sql, params);
  return { key, row: row! };
}

export async function verifyKey(presented: string): Promise<{ app: AppRow; key: KeyRow } | null> {
  const parsed = parseKeyPrefix(presented);
  if (!parsed) return null;
  const key = await one<KeyRow>("select * from api_keys where prefix = $1", [parsed.prefix]);
  if (!key || key.status !== "active") return null;
  if (!safeEqualHex(key.key_hash, hmacHex(env().API_KEY_PEPPER, presented))) return null;
  const app = await one<AppRow>("select * from applications where id = $1 and status = 'active'", [key.application_id]);
  if (!app) return null;
  void query("update api_keys set last_used_at = now() where id = $1", [key.id]).catch(() => {});
  return { app, key };
}

export async function revokeKey(applicationId: string, keyId: string) {
  const r = await one<KeyRow>(
    "update api_keys set status='revoked', revoked_at=now() where id=$1 and application_id=$2 and status='active' returning *",
    [keyId, applicationId],
  );
  if (!r) throw notFound("Active API key");
  return r;
}

/** Revoke the old key and mint a replacement of the same kind. */
export async function rotateKey(applicationId: string, keyId: string) {
  const old = await revokeKey(applicationId, keyId);
  return createKey(applicationId, old.kind, old.label, old.id);
}

export function assertOriginAllowed(app: AppRow, key: KeyRow, origin: string | null) {
  if (key.kind === "secret") {
    // Secret keys are server-to-server. A browser Origin means it leaked into client code.
    if (origin) throw new ApiError("forbidden", "Secret API keys must not be used from a browser");
    return;
  }
  if (origin && !app.allowed_origins.includes(origin)) {
    throw new ApiError("forbidden", `Origin ${origin} is not allowed for this application`);
  }
}
