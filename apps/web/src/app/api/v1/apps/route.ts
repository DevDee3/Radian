import { route, body, needUser, paging, Paged, Created, preflight } from "@/server/http";
import { appInput, createApp, listApps } from "@/server/services/apps";

export const GET = route(async (ctx) => {
  const u = needUser(ctx, "developer"); const p = paging(ctx.url);
  const { rows, total } = await listApps(u.id, p.limit, p.offset);
  return new Paged(rows, { page: p.page, limit: p.limit, total });
});
export const POST = route(async (ctx) => {
  const u = needUser(ctx, "developer");
  return new Created(await createApp(u.id, await body(ctx, appInput)));
});
