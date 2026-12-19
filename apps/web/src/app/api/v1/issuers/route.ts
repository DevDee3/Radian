import { route, body, needUser, needApp, paging, Paged, Created, preflight } from "@/server/http";
import { createIssuer, issuerInput, listIssuers } from "@/server/services/issuers";

export const OPTIONS = () => preflight();
export const GET = route(async (ctx) => {
  const p = paging(ctx.url);
  const { rows, total } = await listIssuers(p.limit, p.offset);
  if (!ctx.principal) needApp(ctx);
  return new Paged(rows, { page: p.page, limit: p.limit, total });
});
export const POST = route(async (ctx) => {
  const u = needUser(ctx, "issuer");
  return new Created(await createIssuer(u.id, await body(ctx, issuerInput)));
});
