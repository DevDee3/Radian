import { z } from "zod";
import { one, query, withTx } from "../db";
import { ApiError, forbidden, notFound } from "../errors";
import { createKey, type AppRow } from "../auth/apikeys";

const origin = z.string().refine(s => { try { const u = new URL(s); return u.origin === s && /^https?:$/.test(u.protocol); } catch { return false; } }, "Use an origin like https://app.example.com (no path or trailing slash)");

export const appInput = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).default(""),
  allowedOrigins: z.array(origin).max(20).default([]),
  network: z.literal("testnet").default("testnet"),
});
export const appPatch = z.object({
  description: z.string().trim().max(500), allowedOrigins: z.array(origin).max(20), status: z.enum(["active", "disabled"]),
}).partial().refine(o => Object.keys(o).length > 0, "Nothing to update");

export async function createApp(userId: string, input: z.infer<typeof appInput>) {
  return withTx(async (c) => {
    const app = (await c.query<AppRow>(
      "insert into applications(owner_user_id, name, description, allowed_origins, network) values ($1,$2,$3,$4,$5) returning *",
      [userId, input.name, input.description, input.allowedOrigins, input.network])).rows[0]!;
    const pk = await createKey(app.id, "publishable", "Default publishable key", undefined, c);
    const sk = await createKey(app.id, "secret", "Default secret key", undefined, c);
    return { app, publishableKey: pk.key, secretKey: sk.key, note: "Store the secret key now. It is shown once and cannot be retrieved later." };
  });
}

export async function assertAppOwner(userId: string, appId: string): Promise<AppRow> {
  if (!/^[0-9a-f-]{36}$/.test(appId)) throw notFound("Application");
  const a = await one<AppRow>("select * from applications where id = $1", [appId]);
  if (!a) throw notFound("Application");
  if (a.owner_user_id !== userId) throw forbidden("You do not own this application");
  return a;
}

export const listApps = async (userId: string, limit: number, offset: number) => {
  const rows = await query<AppRow>("select * from applications where owner_user_id = $1 order by created_at desc limit $2 offset $3", [userId, limit, offset]);
  const total = await one<{ n: string }>("select count(*)::text n from applications where owner_user_id = $1", [userId]);
  return { rows: rows.rows, total: Number(total?.n ?? 0) };
};

export async function updateApp(userId: string, appId: string, patch: z.infer<typeof appPatch>) {
  await assertAppOwner(userId, appId);
  const sets: string[] = []; const params: unknown[] = [];
  if (patch.description !== undefined) { params.push(patch.description); sets.push(`description = $${params.length}`); }
  if (patch.allowedOrigins !== undefined) { params.push(patch.allowedOrigins); sets.push(`allowed_origins = $${params.length}`); }
  if (patch.status !== undefined) { params.push(patch.status); sets.push(`status = $${params.length}`); }
  params.push(appId);
  return (await one<AppRow>(`update applications set ${sets.join(", ")} where id = $${params.length} returning *`, params))!;
}

export async function listKeys(appId: string) {
  // Never selects key_hash.
  return (await query("select id, kind, prefix, label, status, created_at, last_used_at, revoked_at from api_keys where application_id = $1 order by created_at desc", [appId])).rows;
}

export async function appForKeyMgmt(userId: string, appId: string, kind: "publishable" | "secret") {
  const app = await assertAppOwner(userId, appId);
  if (app.status !== "active") throw new ApiError("conflict", "Application is disabled");
  return { app, kind };
}
