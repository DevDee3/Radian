import { z } from "zod";
import { route, body, needApp, preflight } from "@/server/http";
import { verifyChallenge } from "@/server/auth/investor";
import { stellarAccount } from "@/server/services/issuers";

export const OPTIONS = () => preflight();
export const POST = route(async (ctx) => {
  needApp(ctx);
  const { wallet, signedXdr } = await body(ctx, z.object({ wallet: stellarAccount, signedXdr: z.string().min(20) }));
  return { token: verifyChallenge(signedXdr, wallet), wallet, expiresInSeconds: 3600 };
});
