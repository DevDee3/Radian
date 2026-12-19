import { z } from "zod";
import { route, body, Created } from "@/server/http";
import { registerUser } from "@/server/auth/session";

const schema = z.object({
  email: z.email().max(200),
  password: z.string().min(10, "Use at least 10 characters").max(200),
  role: z.enum(["issuer", "developer"]),
  displayName: z.string().trim().min(2).max(80),
});
export const POST = route(async (ctx) => new Created(await registerUser({ ...(await body(ctx, schema)) })));
