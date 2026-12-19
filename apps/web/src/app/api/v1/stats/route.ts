import { route } from "@/server/http";
import { platformStats } from "@/server/services/analytics";

// Public, aggregate-only counts straight from the database.
export const GET = route(async () => platformStats());
