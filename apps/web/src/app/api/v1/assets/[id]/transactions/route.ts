import { route, paging, Paged, needApp } from "@/server/http";
import { forbidden, unauthorized } from "@/server/errors";
import { assertAssetOwner } from "@/server/services/assets";
import { listSubscriptions } from "@/server/services/subscriptions";

export const GET = route(async (ctx) => {
  if (!ctx.principal) throw unauthorized();
  const p = paging(ctx.url); const assetId = ctx.params.id!;
  let filter;
  if (ctx.principal.kind === "user") {
    if (ctx.principal.user.role !== "issuer") throw forbidden("Only the issuing organisation can list all transactions for an asset");
    await assertAssetOwner(ctx.principal.user.id, assetId);
    filter = { assetId };
  } else {
    const a = needApp(ctx, { secretOnly: true });
    filter = { assetId, appId: a.app.id };
  }
  const { rows, total } = await listSubscriptions(filter, p.limit, p.offset);
  return new Paged(rows, { page: p.page, limit: p.limit, total });
});
