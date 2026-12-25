import { NextResponse } from "next/server";
import { googleAccount } from "@/server/auth/google";
import { googleLogin, SESSION_COOKIE } from "@/server/auth/session";

const STATE_COOKIE = "radian_google_state";
const ROLE_COOKIE = "radian_google_role";

function cookieValue(request: Request, name: string) {
  return request.headers.get("cookie")?.split(";").map(v => v.trim()).find(v => v.startsWith(`${name}=`))?.slice(name.length + 1) ?? "";
}

function failure(request: Request, code: string) {
  return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(code)}`, request.url));
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("error")) return failure(request, "Google sign-in was cancelled");
  const state = url.searchParams.get("state");
  const expected = cookieValue(request, STATE_COOKIE);
  if (!state || !expected || state !== expected) return failure(request, "Google sign-in could not be verified");
  const code = url.searchParams.get("code");
  if (!code) return failure(request, "Google did not return an authorization code");

  try {
    const role = cookieValue(request, ROLE_COOKIE);
    const session = await googleLogin(await googleAccount(code, request), role === "issuer" || role === "developer" ? role : undefined);
    const target = session.user.role === "issuer" ? "/dashboard/issuer" : "/dashboard/developer";
    const response = NextResponse.redirect(new URL(target, request.url));
    response.cookies.set(SESSION_COOKIE, session.token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: session.expires });
    response.cookies.delete(STATE_COOKIE);
    response.cookies.delete(ROLE_COOKIE);
    return response;
  } catch (error) {
    const message = error instanceof Error && error.message.includes("Choose an account type") ? "Choose an account type to create a Google account" : "Google sign-in failed";
    return failure(request, message);
  }
}
