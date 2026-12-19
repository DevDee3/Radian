import { route, needApp, preflight, investorWallet } from "@/server/http";
import { forbidden } from "@/server/errors";
import { investorByRef, portfolio } from "@/server/services/investors";

export const OPTIONS = () => preflight();
export const GET = route(async (ctx) => {
  const a = needApp(ctx);
  const ref = ctx.params.id!;
  const inv = await investorByRef(ref);
  if (a.key.kind === "publishable" && investorWallet(ctx) !== inv.wallet_address) throw forbidden("Wallet proof does not match this investor");
  return { investor: inv, holdings: await portfolio(inv.id, a.app.id), note: "Holdings are subscriptions whose Stellar payment Radian verified on the network." };
});
