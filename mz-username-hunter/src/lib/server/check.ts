import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Platform } from "../platforms";
import { RESULT_COLUMNS, type CheckReply, type ResultRow } from "../types";
import { createSnapchatVerifier } from "../verify/snapchat";
import { createTikTokVerifier } from "../verify/tiktok";
import type { CheckOutcome, PlatformVerifier } from "../verify/types";
import { ApiError, logActivity, must, rateLimit } from "./api";
import { logError } from "./log";

const verifiers: Record<Platform, PlatformVerifier> = {
  tiktok: createTikTokVerifier({ endpoint: process.env.TIKTOK_OEMBED_URL || undefined }),
  snapchat: createSnapchatVerifier(),
};

const skipped = (reason: CheckOutcome["reason"]): CheckOutcome => ({
  status: "unconfirmed", method: "none", reason, completed: false,
});

/** Checks the caller's own results one after another. */
export async function checkResults(admin: SupabaseClient, userId: string, ids: string[]): Promise<CheckReply> {
  const rows = must(
    await admin.from("results").select(RESULT_COLUMNS).eq("user_id", userId).in("id", ids),
  ) as unknown as ResultRow[];
  if (!rows.length) throw new ApiError("not_found", 404);
  rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));

  const settings = must(await admin.from("app_settings").select("*").single());
  const states = must(await admin.from("provider_state").select("platform, paused_until")) as {
    platform: Platform; paused_until: string | null;
  }[];
  const paused = new Set(states.filter((s) => s.paused_until && new Date(s.paused_until) > new Date()).map((s) => s.platform));

  const reply: CheckReply = { results: [], remaining: null, stopped: null };
  let performed = 0;
  const deadline = Date.now() + 6000; // well inside common serverless limits

  for (const row of rows) {
    if (Date.now() > deadline) {
      reply.stopped = "time";
      break;
    }
    const verifier = verifiers[row.platform];
    let outcome: CheckOutcome;
    let started = 0;

    if (!verifier.usesNetwork) {
      outcome = await verifier.check(row.username);
    } else {
      const age = row.last_checked_at ? (Date.now() - Date.parse(row.last_checked_at)) / 1000 : Infinity;
      if (row.method === "official_api" && age < settings.recheck_cooldown_seconds) {
        reply.results.push({ row, notice: "cooldown", waitSeconds: Math.ceil(settings.recheck_cooldown_seconds - age) });
        continue;
      }
      if (!settings.tiktok_check_enabled) outcome = skipped("disabled");
      else if (paused.has(row.platform)) outcome = skipped("paused");
      else {
        const [q] = must(await admin.rpc("consume_quota", { p_user: userId, p_kind: "check", p_amount: 1 })) as {
          granted: number; used: number; quota: number;
        }[];
        if (!q.granted) {
          if (reply.results.length) {
            reply.stopped = "quota";
            break;
          }
          throw new ApiError("quota_check", 429, { quota: q.quota });
        }
        const refund = async () =>
          must(await admin.rpc("refund_quota", { p_user: userId, p_kind: "check", p_amount: 1 }));
        reply.remaining = q.quota - q.used;
        if (!(await rateLimit(`provider:${row.platform}`, settings.global_checks_per_minute))) {
          outcome = skipped("rate_limited");
        } else {
          if (performed++) await new Promise((r) => setTimeout(r, 300));
          started = Date.now();
          outcome = await verifier.check(row.username);
        }
        if (!outcome.completed) {
          await refund();
          reply.remaining++;
        }
      }
    }

    if (outcome.pauseSeconds) {
      paused.add(row.platform);
      must(await admin.from("provider_state").update({
        paused_until: new Date(Date.now() + outcome.pauseSeconds * 1000).toISOString(),
        reason: outcome.reason,
        updated_at: new Date().toISOString(),
      }).eq("platform", row.platform));
      await logError(`verify/${row.platform}`, `provider answered "${outcome.reason}"; checks paused`, {
        http_status: outcome.httpStatus ?? null, pause_seconds: outcome.pauseSeconds,
      });
    }

    if (started || outcome.completed) {
      must(await admin.from("checks").insert({
        user_id: userId, result_id: row.id, platform: row.platform, username: row.username,
        status: outcome.status, method: outcome.method, reason: outcome.reason,
        http_status: outcome.httpStatus ?? null, duration_ms: started ? Date.now() - started : null,
      }));
    }

    if (!outcome.completed) {
      // No usable answer: whatever we knew before still stands.
      reply.results.push({ row, notice: outcome.reason });
      continue;
    }
    if (row.method === "manual" && outcome.status === "unconfirmed") {
      // "Nothing found" is weaker evidence than the user's own try in the app.
      reply.results.push({ row, notice: "kept_manual" });
      continue;
    }
    const updated = must(await admin.from("results").update({
      status: outcome.status, method: outcome.method, reason: outcome.reason, last_checked_at: new Date().toISOString(),
    }).eq("id", row.id).select(RESULT_COLUMNS).single()) as unknown as ResultRow;
    reply.results.push({ row: updated, notice: null });
  }

  await logActivity(admin, userId, "check", { names: reply.results.map((r) => r.row.username), platform: rows[0].platform });
  return reply;
}
