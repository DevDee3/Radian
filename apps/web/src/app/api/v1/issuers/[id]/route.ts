import { route, preflight, needApp } from "@/server/http";
import { publicIssuer } from "@/server/services/issuers";
import { unauthorized } from "@/server/errors";

export const OPTIONS = () => preflight();
export const GET = route(async (ctx) => {
  if (!ctx.principal) throw unauthorized();
  return publicIssuer(ctx.params.id!);
});
void needApp;
