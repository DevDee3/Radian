import { route, needUser } from "@/server/http";
import { issuerByOwner } from "@/server/services/issuers";

export const GET = route(async (ctx) => {
  const user = needUser(ctx);
  return { user, issuer: user.role === "issuer" ? await issuerByOwner(user.id) : null };
});
