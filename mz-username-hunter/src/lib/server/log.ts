import "server-only";
import { supabaseAdmin } from "../supabase/server";

/** Records an error for the admin panel. Never throws, never stores secrets. */
export async function logError(source: string, error: unknown, context: Record<string, unknown> = {}, userId?: string) {
  const e = error as { message?: string } | null;
  const message = String(e?.message ?? error).slice(0, 1000);
  console.error(`[${source}]`, message);
  try {
    await supabaseAdmin().from("error_logs").insert({ source, message, context, user_id: userId ?? null });
  } catch {
    // The console line above is the fallback.
  }
}
