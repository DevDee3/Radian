import { NextResponse } from "next/server";
import { route, Raw, sessionTokenFrom } from "@/server/http";
import { logout, SESSION_COOKIE } from "@/server/auth/session";

export const POST = route(async (ctx) => {
  await logout(sessionTokenFrom(ctx.req));
  const res = NextResponse.json({ data: { ok: true } });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return new Raw(res);
});
