import "server-only";
import { cache } from "react";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, one, query } from "./db";
import type { Locale } from "./i18n";

const COOKIE = "oddly_session";
const DAYS = 30;

export type User = {
  id: string;
  email: string;
  name: string;
  role: "member" | "admin";
  created_at: Date;
  balance: number;
  earned: number;
  member_until: Date | null;
};

const sha = (v: string) => createHash("sha256").update(v).digest("hex");

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const user = await one<User>(
    `select u.id, u.email, u.name, u.role, u.created_at,
       coalesce((select sum(delta) from oddly.points_ledger where user_id = u.id), 0)::int as balance,
       coalesce((select sum(delta) from oddly.points_ledger where user_id = u.id and delta > 0), 0)::int as earned,
       (select expires_at from oddly.memberships where user_id = u.id and expires_at > now()) as member_until
     from oddly.sessions s join oddly.users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [sha(token)],
  );
  return user ?? null;
});

export async function requireUser(locale: Locale, next: string) {
  const user = await currentUser();
  if (!user) redirect(`/${locale}/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Every admin page and every admin action calls this; the layout alone is not a guard. */
export async function requireAdmin(locale: Locale) {
  const user = await requireUser(locale, `/${locale}/admin`);
  if (user.role !== "admin") redirect(`/${locale}`);
  return user;
}

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await query("delete from oddly.sessions where expires_at < now()");
  await query("insert into oddly.sessions(token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3::int))", [
    sha(token), userId, DAYS,
  ]);
  const host = (await headers()).get("host") ?? "";
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && !/^(localhost|127\.0\.0\.1)(:|$)/.test(host),
    path: "/",
    maxAge: DAYS * 86400,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await query("delete from oddly.sessions where token_hash = $1", [sha(token)]);
  jar.delete(COOKIE);
}

/** True when the caller may try again: at most `limit` attempts per key in 15 minutes. */
export async function allowAttempt(key: string, limit: number) {
  return (await getDb()).tx(async (t) => {
    await t.query("delete from oddly.auth_attempts where at < now() - interval '15 minutes'");
    const [{ n }] = await t.query<{ n: number }>("select count(*)::int as n from oddly.auth_attempts where key = $1", [key]);
    if (n >= limit) return false;
    await t.query("insert into oddly.auth_attempts(key) values ($1)", [key]);
    return true;
  });
}

export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}
