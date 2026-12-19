import { z } from "zod";
import { route, body, needApp, preflight } from "@/server/http";
import { buildChallenge } from "@/server/auth/investor";
import { stellarAccount } from "@/server/services/issuers";

export const OPTIONS = () => preflight();
export const POST = route(async (ctx) => { needApp(ctx); return buildChallenge((await body(ctx, z.object({ wallet: stellarAccount }))).wallet); });
