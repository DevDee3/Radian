import { route, needUser } from "@/server/http";
import { appForKeyMgmt } from "@/server/services/apps";
import { revokeKey } from "@/server/auth/apikeys";

export const DELETE = route(async (ctx) => {
  const u = needUser(ctx, "developer");
  const { app } = await appForKeyMgmt(u.id, ctx.params.id!, "secret");
  const k = await revokeKey(app.id, ctx.params.keyId!);
  return { id: k.id, prefix: k.prefix, status: k.status, revokedAt: k.revoked_at };
});
