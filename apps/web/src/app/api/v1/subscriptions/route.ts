import { route, body, needApp, paging, Paged, Created, preflight, investorWallet } from "@/server/http";
import { forbidden, unauthorized } from "@/server/errors";
import { prepareInput, prepareSubscription, listSubscriptions } from "@/server/services/subscriptions";
import { investorByRef } from "@/server/services/investors";
import { query } from "@/server/db";

export const OPTIONS = () => preflight();
export const POST = route(async (ctx) => {
  const a = needApp(ctx);
  return new Created(await prepareSubscription(a.app.id, await body(ctx, prepareInput), ctx.req.headers.get("idempotency-key") ?? undefined));
});
export const GET = route(async (ctx) => {
  if (!ctx.principal) throw unauthorized();
  const p = paging(ctx.url);
  let filter;
  if (ctx.principal.kind === "user") {
    const u = ctx.principal.user;
    if (u.role === "issuer") filter = { issuerUserId: u.id };
    else {
      const apps = (await query<{ id: string }>("select id from applications where owner_user_id = $1", [u.id])).rows.map(r => r.id);
      filter = { appIds: apps };
    }
  } else {
    const a = needApp(ctx);
    if (a.key.kind === "secret") filter = { appId: a.app.id };
    else {
      const wallet = investorWallet(ctx);
      const inv = await investorByRef(wallet).catch(() => null);
      if (!inv) return new Paged([], { page: 1, limit: p.limit, total: 0 });
      filter = { appId: a.app.id, investorId: inv.id };
    }
  }
  void forbidden;
  const { rows, total } = await listSubscriptions(filter, p.limit, p.offset);
  return new Paged(rows, { page: p.page, limit: p.limit, total });
});
