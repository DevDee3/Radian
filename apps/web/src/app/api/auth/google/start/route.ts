import { NextResponse } from "next/server";
import { googleAuthorizationUrl, googleState } from "@/server/auth/google";

const COOKIE = "radian_google_state";
const ROLE_COOKIE = "radian_google_role";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const role = url.searchParams.get("role");
  const state = googleState();
  try {
    const response = NextResponse.redirect(googleAuthorizationUrl(req, state));
    const options = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 };
    response.cookies.set(COOKIE, state, options);
    response.cookies.set(ROLE_COOKIE, role === "issuer" || role === "developer" ? role : "", options);
    return response;
  } catch {
    return NextResponse.redirect(new URL("/login?error=google_not_configured", req.url));
  }
}
