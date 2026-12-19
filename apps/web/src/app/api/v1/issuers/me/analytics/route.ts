import { route, needUser } from "@/server/http";
import { issuerAnalytics } from "@/server/services/analytics";

export const GET = route(async (ctx) => issuerAnalytics(needUser(ctx, "issuer").id));
