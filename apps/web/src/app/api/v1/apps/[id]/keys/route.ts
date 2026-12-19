import { z } from "zod";
import { route, body, needUser, Created } from "@/server/http";
import { appForKeyMgmt, listKeys } from "@/server/services/apps";
import { createKey } from "@/server/auth/apikeys";

const schema = z.object({ kind: z.enum(["publishable", "secret"]), label: z.string().trim().max(60).default("") });
export const GET = route(async (ctx) => {
  const u = needUser(ctx, "developer");
  const { app } = await appForKeyMgmt(u.id, ctx.params.id!, "secret");
  return listKeys(app.id);
});
export const POST = route(async (ctx) => {
  const u = needUser(ctx, "developer"); const input = await body(ctx, schema);
  const { app } = await appForKeyMgmt(u.id, ctx.params.id!, input.kind);
  const { key, row } = await createKey(app.id, input.kind, input.label);
  return new Created({ id: row.id, prefix: row.prefix, kind: row.kind, key, note: "Shown once. Radian stores only a keyed hash." });
});
