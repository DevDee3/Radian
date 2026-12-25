import { randomToken } from "../crypto";

const AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

export function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Google sign-in is not configured");
  return { clientId, clientSecret };
}

export function googleRedirectUri(request: Request) {
  return process.env.GOOGLE_REDIRECT_URI ?? new URL("/api/auth/google/callback", request.url).toString();
}

export function googleState() { return randomToken(32); }

export function googleAuthorizationUrl(request: Request, state: string) {
  const { clientId } = googleConfig();
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", googleRedirectUri(request));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  return url.toString();
}

export async function googleAccount(code: string, request: Request) {
  const { clientId, clientSecret } = googleConfig();
  const tokenResponse = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: googleRedirectUri(request), grant_type: "authorization_code" }),
  });
  if (!tokenResponse.ok) throw new Error("Google authorization code exchange failed");
  const tokens = await tokenResponse.json() as { access_token?: string };
  if (!tokens.access_token) throw new Error("Google did not return an access token");

  const profileResponse = await fetch(USERINFO_URL, { headers: { authorization: `Bearer ${tokens.access_token}` } });
  if (!profileResponse.ok) throw new Error("Google profile request failed");
  const profile = await profileResponse.json() as { sub?: string; email?: string; email_verified?: boolean; name?: string };
  if (!profile.sub || !profile.email || profile.email_verified !== true) throw new Error("Google account email is not verified");
  return { sub: profile.sub, email: profile.email, name: profile.name ?? "Google user" };
}
