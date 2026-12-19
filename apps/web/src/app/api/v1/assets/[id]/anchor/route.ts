import { route, needUser } from "@/server/http";
import { anchorAsset, presentAsset } from "@/server/services/assets";

export const POST = route(async (ctx) => presentAsset(await anchorAsset(needUser(ctx, "issuer").id, ctx.params.id!)));
