import { route, body, needUser } from "@/server/http";
import { appPatch, assertAppOwner, listKeys, updateApp } from "@/server/services/apps";

export const GET = route(async (ctx) => {
  const u = needUser(ctx, "developer");
  const app = await assertAppOwner(u.id, ctx.params.id!);
  return { ...app, keys: await listKeys(app.id) };
});
export const PATCH = route(async (ctx) => {
  const u = needUser(ctx, "developer");
  return updateApp(u.id, ctx.params.id!, await body(ctx, appPatch));
});
