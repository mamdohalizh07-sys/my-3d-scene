import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { accountsEnabled } from "@/lib/env";
import { ApiError, body, fail, rateLimit, sameOrigin } from "@/lib/server/api";
import { checkAsGuest } from "@/lib/server/check";
import { visitorKey } from "@/lib/server/guest";
import { logError } from "@/lib/server/log";
import { supabaseAdmin } from "@/lib/supabase/server";
import { GUEST_CHECKS } from "@/lib/types";

const schema = z.object({ username: z.string().min(1).max(30) });

/** One TikTok check without an account. Nothing about the visitor is saved. */
export async function POST(req: NextRequest) {
  try {
    const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!accountsEnabled || !secret) return fail("not_configured", 503);
    if (!sameOrigin(req)) return fail("bad_origin", 403);
    const { username } = await body(req, schema);
    const key = visitorKey(req.headers, secret);
    if (!(await rateLimit(`guest-api:${key}`, 30))) return fail("too_many_requests", 429);
    return NextResponse.json(await checkAsGuest(supabaseAdmin(), username, () => rateLimit(`guest-check:${key}`, GUEST_CHECKS, 86400)));
  } catch (e) {
    if (e instanceof ApiError) return fail(e.code, e.status, e.details);
    await logError("api/guest-check", e);
    return fail("server_error", 500);
  }
}
