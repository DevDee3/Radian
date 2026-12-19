import { route, needApp, preflight } from "@/server/http";
import { getSubscription } from "@/server/services/subscriptions";

export const OPTIONS = () => preflight();
export const GET = route(async (ctx) => getSubscription(needApp(ctx).app.id, ctx.params.id!));
