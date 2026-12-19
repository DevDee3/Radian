import { route, needUser } from "@/server/http";
import { assertAppOwner } from "@/server/services/apps";
import { appAnalytics } from "@/server/services/analytics";

export const GET = route(async (ctx) => {
  const u = needUser(ctx, "developer");
  const app = await assertAppOwner(u.id, ctx.params.id!);
  return appAnalytics(app.id);
});
