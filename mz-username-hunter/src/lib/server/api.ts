import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { accountsEnabled, SITE_URL } from "../env";
import { supabaseAdmin, supabaseUser } from "../supabase/server";
import { logError } from "./log";
import { getSession, type Session } from "./session";

export type ErrorCode =
  | "not_configured" | "unauthenticated" | "forbidden" | "suspended" | "bad_request" | "bad_origin"
  | "too_many_requests" | "not_found" | "quota_generate" | "quota_check" | "quota_guest" | "favorites_limit"
  | "generation_disabled" | "batch_too_large" | "self_change" | "last_admin" | "wrong_password" | "hunt_running" | "server_error";

export class ApiError extends Error {
  constructor(public code: ErrorCode, public status = 400, public details: Record<string, unknown> = {}) {
    super(code);
  }
}

export const fail = (code: ErrorCode, status: number, details: Record<string, unknown> = {}) =>
  NextResponse.json({ error: { code, ...details } }, { status });

/** Only the site itself may call state-changing endpoints with the user's cookies. */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") === "same-origin";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host || origin === SITE_URL;
  } catch {
    return false;
  }
}

export async function body<T extends z.ZodType>(req: NextRequest, schema: T): Promise<z.output<T>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new ApiError("bad_request");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ApiError("bad_request", 400, { issue: parsed.error.issues[0]?.message });
  return parsed.data;
}

export async function rateLimit(key: string, limit: number, windowSeconds = 60) {
  const { data, error } = await supabaseAdmin().rpc("hit_rate_limit", {
    p_key: key, p_limit: limit, p_window_seconds: windowSeconds,
  });
  if (error) throw error;
  return data as boolean;
}

export interface Ctx<P> {
  req: NextRequest;
  user: Session;
  /** As the user, RLS applies. */
  db: SupabaseClient;
  /** Bypasses RLS. */
  admin: SupabaseClient;
  params: P;
}

interface Options {
  name: string;
  perMinute?: number;
  admin?: boolean;
  /** Suspended users may still leave and delete their data. */
  allowSuspended?: boolean;
}

export function route<P = Record<string, never>>(opts: Options, handler: (ctx: Ctx<P>) => Promise<Response | object | void>) {
  return async (req: NextRequest, context: { params: Promise<P> }): Promise<Response> => {
    let user: Session | null = null;
    try {
      if (!accountsEnabled || !process.env.SUPABASE_SERVICE_ROLE_KEY) return fail("not_configured", 503);
      if (req.method !== "GET" && !sameOrigin(req)) return fail("bad_origin", 403);
      user = await getSession();
      if (!user) return fail("unauthenticated", 401);
      if (user.isSuspended && !opts.allowSuspended) return fail("suspended", 403);
      if (opts.admin && !user.isAdmin) return fail("forbidden", 403);
      if (!(await rateLimit(`${opts.name}:${user.id}`, opts.perMinute ?? 60))) return fail("too_many_requests", 429);
      const result = await handler({
        req, user, db: await supabaseUser(), admin: supabaseAdmin(), params: (await context.params) as P,
      });
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (e) {
      if (e instanceof ApiError) return fail(e.code, e.status, e.details);
      await logError(`api/${opts.name}`, e, { method: req.method }, user?.id);
      return fail("server_error", 500);
    }
  };
}

/** Unwraps a Supabase response, throwing on error. */
export function must<T>(r: { data: T; error: unknown }): NonNullable<T> {
  if (r.error) throw r.error;
  return r.data as NonNullable<T>;
}

export async function logActivity(admin: SupabaseClient, userId: string, action: string, meta: object = {}) {
  must(await admin.from("activity_log").insert({ user_id: userId, action, meta }));
}

export async function audit(admin: SupabaseClient, actorId: string, action: string, target: string, meta: object = {}) {
  must(await admin.from("admin_audit_log").insert({ actor_id: actorId, action, target, meta }));
}

export const uuidParam = (v: string) => {
  if (!z.uuid().safeParse(v).success) throw new ApiError("not_found", 404);
  return v;
};
