import { route, body, needUser, preflight } from "@/server/http";
import { unauthorized } from "@/server/errors";
import { assetPatch, getAsset, presentAsset, updateAsset } from "@/server/services/assets";

export const OPTIONS = () => preflight();
export const GET = route(async (ctx) => {
  if (!ctx.principal) throw unauthorized();
  const owner = ctx.principal.kind === "user" && ctx.principal.user.role === "issuer" ? ctx.principal.user.id : undefined;
  return presentAsset(await getAsset(ctx.params.id!, { onlyActive: true, ownerUserId: owner }));
});
export const PATCH = route(async (ctx) => {
  const u = needUser(ctx, "issuer");
  return presentAsset(await updateAsset(u.id, ctx.params.id!, await body(ctx, assetPatch)));
});
