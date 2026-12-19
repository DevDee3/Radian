import { route, body, needApp, needUser, paging, Paged, Created, preflight, investorWallet } from "@/server/http";
import { unauthorized, forbidden } from "@/server/errors";
import { createRedemption, listRedemptions, redemptionInput } from "@/server/services/redemptions";
import { investorByRef } from "@/server/services/investors";

export const OPTIONS = () => preflight();
export const POST = route(async (ctx) => {
  const a = needApp(ctx);
  const input = await body(ctx, redemptionInput);
  // Publishable keys live in browsers: the wallet must prove it is the requester.
  if (a.key.kind === "publishable" && investorWallet(ctx) !== input.wallet) throw forbidden("Wallet proof does not match the requesting wallet");
  return new Created(await createRedemption(a.app.id, input));
});
export const GET = route(async (ctx) => {
  if (!ctx.principal) throw unauthorized();
  const p = paging(ctx.url);
  let filter;
  if (ctx.principal.kind === "user") filter = { issuerUserId: needUser(ctx, "issuer").id };
  else if (ctx.principal.key.kind === "secret") filter = { appId: ctx.principal.app.id };
  else {
    const inv = await investorByRef(investorWallet(ctx)).catch(() => null);
    if (!inv) return new Paged([], { page: 1, limit: p.limit, total: 0 });
    filter = { appId: ctx.principal.app.id, investorId: inv.id };
  }
  const { rows, total } = await listRedemptions(filter, p.limit, p.offset);
  return new Paged(rows, { page: p.page, limit: p.limit, total });
});
void needApp;
