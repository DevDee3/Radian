import { route, body, needUser, paging, Paged, Created, preflight } from "@/server/http";
import { unauthorized } from "@/server/errors";
import { assetInput, createAsset, listAssets, presentAsset } from "@/server/services/assets";

export const OPTIONS = () => preflight();
export const GET = route(async (ctx) => {
  if (!ctx.principal) throw unauthorized();
  const p = paging(ctx.url);
  const mine = ctx.url.searchParams.get("scope") === "mine" && ctx.principal.kind === "user" && ctx.principal.user.role === "issuer";
  const { rows, total } = await listAssets({
    onlyActive: !mine,
    ownerUserId: mine && ctx.principal.kind === "user" ? ctx.principal.user.id : undefined,
    category: ctx.url.searchParams.get("category") ?? undefined,
    issuerId: ctx.url.searchParams.get("issuerId") ?? undefined,
  }, p.limit, p.offset);
  return new Paged(rows.map(presentAsset), { page: p.page, limit: p.limit, total });
});
export const POST = route(async (ctx) => {
  const u = needUser(ctx, "issuer");
  return new Created(presentAsset(await createAsset(u.id, await body(ctx, assetInput))));
});
