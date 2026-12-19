import { route, needUser, Created } from "@/server/http";
import { appForKeyMgmt } from "@/server/services/apps";
import { rotateKey } from "@/server/auth/apikeys";

export const POST = route(async (ctx) => {
  const u = needUser(ctx, "developer");
  const { app } = await appForKeyMgmt(u.id, ctx.params.id!, "secret");
  const { key, row } = await rotateKey(app.id, ctx.params.keyId!);
  return new Created({ id: row.id, prefix: row.prefix, kind: row.kind, key, note: "The previous key is now revoked. This new key is shown once." });
});
