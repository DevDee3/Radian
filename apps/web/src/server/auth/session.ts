import { randomToken, sha256Hex, hashPassword, verifyPassword } from "../crypto";
import { one, query } from "../db";
import { ApiError, conflict, unauthorized } from "../errors";

export interface SessionUser { id: string; email: string; role: "issuer" | "developer"; display_name: string }

export const SESSION_COOKIE = "radian_session";
const SESSION_DAYS = 7;

export async function registerUser(input: { email: string; password: string; role: "issuer" | "developer"; displayName: string }) {
  const email = input.email.toLowerCase();
  const exists = await one("select 1 from users where email = $1", [email]);
  if (exists) throw conflict("An account with this email already exists");
  const hash = await hashPassword(input.password);
  const u = await one<SessionUser>(
    "insert into users(email, password_hash, role, display_name) values ($1,$2,$3,$4) returning id, email, role, display_name",
    [email, hash, input.role, input.displayName],
  );
  return u!;
}

export async function login(email: string, password: string): Promise<{ user: SessionUser; token: string; expires: Date }> {
  const row = await one<SessionUser & { password_hash: string }>(
    "select id, email, role, display_name, password_hash from users where email = $1", [email.toLowerCase()],
  );
  // Same error for unknown user / wrong password.
  if (!row || !(await verifyPassword(password, row.password_hash))) throw unauthorized("Invalid email or password");
  const token = randomToken(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await query("insert into sessions(user_id, token_hash, expires_at) values ($1,$2,$3)", [row.id, sha256Hex(token), expires]);
  const { password_hash: _ph, ...user } = row;
  return { user, token, expires };
}

export async function userFromToken(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  return one<SessionUser>(
    `select u.id, u.email, u.role, u.display_name from sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now()`, [sha256Hex(token)],
  );
}

export async function logout(token: string | undefined) {
  if (token) await query("delete from sessions where token_hash = $1", [sha256Hex(token)]);
}

export function requireRole(user: SessionUser | null, role: "issuer" | "developer"): SessionUser {
  if (!user) throw unauthorized();
  if (user.role !== role) throw new ApiError("forbidden", `This action requires the ${role} role`);
  return user;
}
