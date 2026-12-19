import { route, body, needUser } from "@/server/http";
import { decideRedemption, decisionInput } from "@/server/services/redemptions";

export const PATCH = route(async (ctx) => decideRedemption(needUser(ctx, "issuer").id, ctx.params.id!, await body(ctx, decisionInput)));
