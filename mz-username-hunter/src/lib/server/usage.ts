import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "../supabase/server";
import { must } from "./api";
import type { Plan } from "./session";

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export async function getUsage(db: SupabaseClient, userId: string) {
  const plan = must(await supabaseAdmin().rpc("effective_plan", { p_user: userId })) as unknown as Plan;
  const now = Date.now();
  const rows = must(await db.from("usage_daily").select("day, generated, checked").gte("day", iso(now - 13 * DAY))) as {
    day: string; generated: number; checked: number;
  }[];
  const daily = Array.from({ length: 14 }, (_, i) => {
    const day = iso(now - (13 - i) * DAY);
    const r = rows.find((x) => x.day === day);
    return { day, generated: r?.generated ?? 0, checked: r?.checked ?? 0 };
  });
  const today = daily[13];
  return {
    plan, daily, today,
    genLeft: Math.max(0, plan.daily_generate_limit - today.generated),
    checkLeft: Math.max(0, plan.daily_check_limit - today.checked),
  };
}
