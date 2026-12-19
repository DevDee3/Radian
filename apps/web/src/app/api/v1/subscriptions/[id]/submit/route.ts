import { route, body, needApp, preflight } from "@/server/http";
import { submitInput, submitSubscription } from "@/server/services/subscriptions";

export const OPTIONS = () => preflight();
export const POST = route(async (ctx) => submitSubscription(needApp(ctx).app.id, ctx.params.id!, (await body(ctx, submitInput)).signedXdr));
