import { z } from "zod";
import { NextResponse } from "next/server";
import { route, body, Raw } from "@/server/http";
import { login, SESSION_COOKIE } from "@/server/auth/session";

const schema = z.object({ email: z.email(), password: z.string().min(1).max(200) });
export const POST = route(async (ctx) => {
  const { email, password } = await body(ctx, schema);
  const { user, token, expires } = await login(email, password);
  const res = NextResponse.json({ data: user });
  res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires });
  return new Raw(res);
});
