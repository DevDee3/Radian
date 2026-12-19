import { NextResponse } from "next/server";
import { z, ZodError, type ZodType } from "zod";
import { ApiError, forbidden, unauthorized } from "./errors";
import { rateLimit } from "./ratelimit";
import { query } from "./db";
import { SESSION_COOKIE, userFromToken, requireRole, type SessionUser } from "./auth/session";
import { assertOriginAllowed, verifyKey, type AppRow, type KeyRow } from "./auth/apikeys";
import { verifyToken as verifyInvestorToken } from "./auth/investor";

export type Principal =
  | { kind: "user"; user: SessionUser }
  | { kind: "app"; app: AppRow; key: KeyRow };

export interface Ctx {
  req: Request;
  url: URL;
  params: Record<string, string>;
  principal: Principal | null;
  requestId: string;
}

export class Paged<T> { constructor(readonly data: T[], readonly meta: { page: number; limit: number; total: number }) {} }
export class Created<T> { constructor(readonly data: T) {} }
export class Raw { constructor(readonly response: Response) {} }

const CORS_BASE = {
  "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Authorization,Content-Type,X-Radian-Investor,Idempotency-Key",
  "Access-Control-Max-Age": "600",
  Vary: "Origin",
};

/** Preflight carries no key, so it is permissive; the real request is origin-checked against the key's allow-list. */
export function preflight(): Response {
  return new Response(null, { status: 204, headers: { ...CORS_BASE, "Access-Control-Allow-Origin": "*" } });
}

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function sessionTokenFrom(req: Request): string | undefined {
  return parseCookies(req.headers.get("cookie"))[SESSION_COOKIE];
}

async function resolvePrincipal(req: Request): Promise<Principal | null> {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer rdn_")) {
    const found = await verifyKey(auth.slice(7).trim());
    if (!found) throw unauthorized("Invalid or revoked API key");
    assertOriginAllowed(found.app, found.key, req.headers.get("origin"));
    return { kind: "app", app: found.app, key: found.key };
  }
  const user = await userFromToken(sessionTokenFrom(req));
  return user ? { kind: "user", user } : null;
}

export function requestIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

type Handler = (ctx: Ctx) => Promise<unknown>;

export function route(handler: Handler) {
  return async (req: Request, routeCtx?: { params?: Promise<Record<string, string>> }): Promise<Response> => {
    const started = Date.now();
    const requestId = crypto.randomUUID();
    const url = new URL(req.url);
    let principal: Principal | null = null;
    let res: Response;
    try {
      principal = await resolvePrincipal(req);
      const limitKey = principal ? (principal.kind === "app" ? `app:${principal.key.id}` : `user:${principal.user.id}`) : `ip:${requestIp(req)}`;
      const limit = principal?.kind === "app" ? (principal.key.kind === "secret" ? 600 : 120) : principal ? 300 : 60;
      const rl = rateLimit(limitKey, limit);
      if (!rl.ok) throw new ApiError("rate_limited", "Rate limit exceeded", { limit: rl.limit }, { "Retry-After": String(rl.retryAfterSec) });
      const params = routeCtx?.params ? await routeCtx.params : {};
      const out = await handler({ req, url, params, principal, requestId });
      res = toResponse(out);
      res.headers.set("X-RateLimit-Limit", String(rl.limit));
      res.headers.set("X-RateLimit-Remaining", String(rl.remaining));
    } catch (e) {
      res = errorResponse(e, requestId);
    }
    res.headers.set("X-Request-Id", requestId);
    const origin = req.headers.get("origin");
    if (principal?.kind === "app" && origin && principal.app.allowed_origins.includes(origin)) {
      for (const [k, v] of Object.entries({ ...CORS_BASE, "Access-Control-Allow-Origin": origin })) res.headers.set(k, v);
    }
    if (principal?.kind === "app") {
      void query(
        "insert into api_logs(application_id, key_id, method, path, status, duration_ms) values ($1,$2,$3,$4,$5,$6)",
        [principal.app.id, principal.key.id, req.method, url.pathname, res.status, Date.now() - started],
      ).catch(() => {});
    }
    return res;
  };
}

function toResponse(out: unknown): Response {
  if (out instanceof Raw) return out.response;
  if (out instanceof Paged) return NextResponse.json({ data: out.data, meta: out.meta });
  if (out instanceof Created) return NextResponse.json({ data: out.data }, { status: 201 });
  return NextResponse.json({ data: out });
}

function errorResponse(e: unknown, requestId: string): Response {
  if (e instanceof ApiError) {
    return NextResponse.json({ error: { code: e.code, message: e.message, details: e.details, requestId } }, { status: e.status, headers: e.headers });
  }
  if (e instanceof ZodError) {
    return NextResponse.json(
      { error: { code: "validation_failed", message: "Request validation failed", details: e.issues.map(i => ({ path: i.path.join("."), message: i.message })), requestId } },
      { status: 422 },
    );
  }
  console.error(`[${requestId}]`, e);
  return NextResponse.json({ error: { code: "internal_error", message: "Internal server error", requestId } }, { status: 500 });
}

export async function body<T extends ZodType>(ctx: Ctx, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try { raw = await ctx.req.json(); } catch { throw new ApiError("bad_request", "Body must be valid JSON"); }
  return schema.parse(raw);
}

export function paging(url: URL) {
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 20) || 20));
  return { page, limit, offset: (page - 1) * limit };
}

// ---- guards ----
export function needUser(ctx: Ctx, role?: "issuer" | "developer"): SessionUser {
  if (ctx.principal?.kind !== "user") throw unauthorized("Sign in to the dashboard to do this");
  return role ? requireRole(ctx.principal.user, role) : ctx.principal.user;
}
export function needApp(ctx: Ctx, opts: { secretOnly?: boolean } = {}) {
  if (ctx.principal?.kind !== "app") throw unauthorized("An API key is required");
  if (opts.secretOnly && ctx.principal.key.kind !== "secret") throw forbidden("This endpoint requires a secret API key");
  return ctx.principal;
}
/** Wallet proven by an investor token (wallet-signed challenge). */
export function investorWallet(ctx: Ctx): string {
  const w = verifyInvestorToken(ctx.req.headers.get("x-radian-investor"));
  if (!w) throw unauthorized("Wallet verification required: sign the Radian challenge to get an investor token");
  return w;
}
