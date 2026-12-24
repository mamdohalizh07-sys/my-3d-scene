import { NextResponse } from "next/server";
import { accountsEnabled, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";

export const dynamic = "force-dynamic";

/** For uptime monitors: 200 when the site and its database answer. */
export async function GET() {
  if (!accountsEnabled || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ status: "guest_mode", database: "not_configured" });
  }
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/plans?select=id&limit=1`, {
      headers: { apikey: SUPABASE_ANON_KEY }, cache: "no-store", signal: AbortSignal.timeout(4000),
    });
    if (r.ok) return NextResponse.json({ status: "ok", database: "ok" });
  } catch {
    // fall through
  }
  return NextResponse.json({ status: "degraded", database: "unreachable" }, { status: 503 });
}
