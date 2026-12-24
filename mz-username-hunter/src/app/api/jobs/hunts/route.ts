import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { fail, must } from "@/lib/server/api";
import { workOnHunt } from "@/lib/server/hunts";
import { logError } from "@/lib/server/log";
import { supabaseAdmin } from "@/lib/supabase/server";

export const maxDuration = 60;

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Called by the database (pg_cron) while a hunt is running. */
export async function POST(req: NextRequest) {
  const given = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!given || !process.env.SUPABASE_SERVICE_ROLE_KEY) return fail("unauthenticated", 401);
  try {
    const admin = supabaseAdmin();
    const { secret } = must(await admin.from("hunt_runner").select("secret").single());
    if (!timingSafeEqual(digest(given), digest(secret))) return fail("unauthenticated", 401);
    return NextResponse.json({ worked: await workOnHunt(admin) });
  } catch (e) {
    await logError("jobs/hunts", e);
    return fail("server_error", 500);
  }
}
