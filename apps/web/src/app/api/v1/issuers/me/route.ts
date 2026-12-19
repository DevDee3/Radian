import { route, body, needUser } from "@/server/http";
import { issuerByOwner, issuerPatch, updateIssuer } from "@/server/services/issuers";

export const GET = route(async (ctx) => (await issuerByOwner(needUser(ctx, "issuer").id)) ?? null);
export const PATCH = route(async (ctx) => updateIssuer(needUser(ctx, "issuer").id, await body(ctx, issuerPatch)));
