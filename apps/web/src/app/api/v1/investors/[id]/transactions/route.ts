import { route, needApp, preflight, investorWallet, paging, Paged } from "@/server/http";
import { forbidden } from "@/server/errors";
import { investorByRef } from "@/server/services/investors";
import { listSubscriptions } from "@/server/services/subscriptions";

export const OPTIONS = () => preflight();
export const GET = route(async (ctx) => {
  const a = needApp(ctx); const p = paging(ctx.url);
  const inv = await investorByRef(ctx.params.id!);
  if (a.key.kind === "publishable" && investorWallet(ctx) !== inv.wallet_address) throw forbidden("Wallet proof does not match this investor");
  const { rows, total } = await listSubscriptions({ appId: a.app.id, investorId: inv.id }, p.limit, p.offset);
  return new Paged(rows, { page: p.page, limit: p.limit, total });
});
