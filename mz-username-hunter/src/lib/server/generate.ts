import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { generate, type GenerateParams } from "../generator";
import type { ResultRow } from "../types";
import { ApiError, logActivity, must } from "./api";

export async function createSearch(admin: SupabaseClient, userId: string, p: GenerateParams, requested: number) {
  const { platform, length, style, ...rest } = p;
  const params: Partial<typeof rest> = { ...rest };
  delete params.count;
  return (must(await admin.from("searches")
    .insert({ user_id: userId, platform, length, style, params, requested })
    .select("id").single()) as { id: string }).id;
}

/** Draws names the user never had and stores them under a search. */
export async function generateNames(admin: SupabaseClient, userId: string, p: GenerateParams, openSearch: () => Promise<string>) {
  const settings = must(await admin.from("app_settings").select("generation_enabled").single());
  if (!settings.generation_enabled) throw new ApiError("generation_disabled", 503);
  const [q] = must(await admin.rpc("consume_quota", { p_user: userId, p_kind: "generate", p_amount: p.count })) as {
    granted: number; used: number; quota: number;
  }[];
  if (!q.granted) throw new ApiError("quota_generate", 429, { quota: q.quota });

  const kept: ResultRow[] = [];
  let exhausted = false;
  let searchId: string;
  try {
    searchId = await openSearch();
    // The database drops names this user already has; draw again until full.
    const seen = new Set<string>();
    for (let round = 0; round < 6 && kept.length < q.granted && !exhausted; round++) {
      const need = q.granted - kept.length;
      const batch = generate({ ...p, count: Math.min(5000, need * 2 * 4 ** round) }, seen);
      exhausted = batch.exhausted;
      if (!batch.candidates.length) break;
      batch.candidates.forEach((c) => seen.add(c.username));
      // Shuffled, so a large draw is not biased towards the highest scores.
      const draw = batch.candidates.map((c) => ({ c, k: Math.random() })).sort((a, b) => a.k - b.k).map((x) => x.c);
      kept.push(...(must(await admin.rpc("store_results", {
        p_user: userId, p_search: searchId, p_platform: p.platform,
        p_names: draw.map((c) => c.username), p_scores: draw.map((c) => c.score), p_limit: need,
      })) as ResultRow[]));
    }
  } finally {
    const unused = q.granted - kept.length;
    if (unused) must(await admin.rpc("refund_quota", { p_user: userId, p_kind: "generate", p_amount: unused }));
  }
  await logActivity(admin, userId, "generate", { platform: p.platform, length: p.length, style: p.style, count: kept.length });
  return {
    searchId, kept,
    exhausted: exhausted || kept.length < q.granted,
    limitedByQuota: q.granted < p.count,
    remaining: q.quota - q.used + (q.granted - kept.length),
  };
}
