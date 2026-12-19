import { route, body, needApp, preflight, Created } from "@/server/http";
import { getAsset, type AssetRow } from "@/server/services/assets";
import { eligibilityInput, runEligibility } from "@/server/services/investors";

export const OPTIONS = () => preflight();
export const POST = route(async (ctx) => {
  const a = needApp(ctx);
  const asset = await getAsset(ctx.params.id!, { onlyActive: true });
  return new Created(await runEligibility(a.app.id, asset as AssetRow, await body(ctx, eligibilityInput)));
});
