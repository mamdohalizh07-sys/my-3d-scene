import { generate, generateSchema } from "@/lib/generator";
import { ApiError, body, logActivity, must, route } from "@/lib/server/api";
import type { Plan } from "@/lib/server/session";
import type { ResultRow } from "@/lib/types";

export const POST = route({ name: "generate", perMinute: 20 }, async ({ req, user, admin }) => {
  const p = await body(req, generateSchema);
  const settings = must(await admin.from("app_settings").select("generation_enabled").single());
  if (!settings.generation_enabled) throw new ApiError("generation_disabled", 503);
  const plan = must(await admin.rpc("effective_plan", { p_user: user.id })) as unknown as Plan;
  if (p.count > plan.max_batch) throw new ApiError("batch_too_large", 400, { max: plan.max_batch });

  const [q] = must(await admin.rpc("consume_quota", { p_user: user.id, p_kind: "generate", p_amount: p.count })) as {
    granted: number; used: number; quota: number;
  }[];
  if (!q.granted) throw new ApiError("quota_generate", 429, { quota: q.quota });

  const kept: ResultRow[] = [];
  let exhausted = false;
  let searchId: string;
  try {
    const { platform, length, style, count, ...params } = p;
    searchId = (must(await admin.from("searches")
      .insert({ user_id: user.id, platform, length, style, params, requested: count })
      .select("id").single()) as { id: string }).id;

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
        p_user: user.id, p_search: searchId, p_platform: platform,
        p_names: draw.map((c) => c.username), p_scores: draw.map((c) => c.score), p_limit: need,
      })) as ResultRow[]));
    }
    must(await admin.from("searches").update({ generated: kept.length }).eq("id", searchId));
  } finally {
    const unused = q.granted - kept.length;
    if (unused) must(await admin.rpc("refund_quota", { p_user: user.id, p_kind: "generate", p_amount: unused }));
  }

  await logActivity(admin, user.id, "generate", { platform: p.platform, length: p.length, style: p.style, count: kept.length });
  kept.sort((a, b) => b.score - a.score || a.username.localeCompare(b.username));
  return {
    searchId,
    results: kept,
    exhausted: exhausted || (kept.length < q.granted),
    limitedByQuota: q.granted < p.count,
    remaining: q.quota - q.used + (q.granted - kept.length),
  };
});
