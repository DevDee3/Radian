import { route, needUser, paging, Paged } from "@/server/http";
import { assertAppOwner } from "@/server/services/apps";
import { recentLogs } from "@/server/services/analytics";

export const GET = route(async (ctx) => {
  const u = needUser(ctx, "developer");
  const app = await assertAppOwner(u.id, ctx.params.id!); const p = paging(ctx.url);
  const { rows, total } = await recentLogs(app.id, p.limit, p.offset);
  return new Paged(rows, { page: p.page, limit: p.limit, total });
});
