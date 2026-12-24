import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { validateUsername, type Platform } from "../platforms";
import { RESULT_COLUMNS, type CheckReply, type GuestCheckReply, type ResultRow } from "../types";
import { createSnapchatVerifier } from "../verify/snapchat";
import { createTikTokVerifier } from "../verify/tiktok";
import type { CheckOutcome, PlatformVerifier } from "../verify/types";
import { ApiError, logActivity, must, rateLimit } from "./api";
import { logError } from "./log";

const verifiers: Record<Platform, PlatformVerifier> = {
  tiktok: createTikTokVerifier({ endpoint: process.env.TIKTOK_OEMBED_URL || undefined }),
  snapchat: createSnapchatVerifier(),
};

const future = (iso: string | null) => !!iso && new Date(iso) > new Date();

const skipped = (reason: CheckOutcome["reason"]): CheckOutcome => ({
  status: "unconfirmed", method: "none", reason, completed: false,
});

/** The platform asked us to stop: stop for everybody. */
async function pauseProvider(admin: SupabaseClient, platform: Platform, outcome: CheckOutcome) {
  if (outcome.pagePauseSeconds) {
    must(await admin.from("provider_state").update({
      page_paused_until: new Date(Date.now() + outcome.pagePauseSeconds * 1000).toISOString(),
    }).eq("platform", platform));
    await logError(`verify/${platform}-page`, "the public page was refused or unreadable; that step is paused", { pause_seconds: outcome.pagePauseSeconds });
  }
  if (!outcome.pauseSeconds) return;
  must(await admin.from("provider_state").update({
    paused_until: new Date(Date.now() + outcome.pauseSeconds * 1000).toISOString(),
    reason: outcome.reason,
    updated_at: new Date().toISOString(),
  }).eq("platform", platform));
  await logError(`verify/${platform}`, `provider answered "${outcome.reason}"; checks paused`, {
    http_status: outcome.httpStatus ?? null, pause_seconds: outcome.pauseSeconds,
  });
}

/** One TikTok check for a visitor. Same switches, pauses and limits as members. */
export async function checkAsGuest(admin: SupabaseClient, username: string, takeTurn: () => Promise<boolean>): Promise<GuestCheckReply> {
  const reply = ({ status, reason, completed }: CheckOutcome): GuestCheckReply => ({ status, reason, completed });
  if (validateUsername("tiktok", username)) return { status: "invalid", reason: "rule_violation", completed: true };
  const settings = must(await admin.from("app_settings").select("*").single());
  if (!settings.tiktok_check_enabled) return reply(skipped("disabled"));
  const { paused_until, page_paused_until } = must(await admin.from("provider_state").select("paused_until, page_paused_until").eq("platform", "tiktok").single());
  if (future(paused_until)) return reply(skipped("paused"));
  if (!(await takeTurn())) throw new ApiError("quota_guest", 429);
  // Visitors share at most half of the site's budget, so members always get through.
  const perMinute = settings.global_checks_per_minute;
  if (!(await rateLimit("provider:tiktok:guests", Math.floor(perMinute / 2))) || !(await rateLimit("provider:tiktok", perMinute))) {
    return reply(skipped("rate_limited"));
  }
  const outcome = await verifiers.tiktok.check(username, { readPage: settings.tiktok_page_check_enabled && !future(page_paused_until) });
  await pauseProvider(admin, "tiktok", outcome);
  return reply(outcome);
}

/** Checks the caller's own results one after another. */
export async function checkResults(admin: SupabaseClient, userId: string, ids: string[]): Promise<CheckReply> {
  const rows = must(
    await admin.from("results").select(RESULT_COLUMNS).eq("user_id", userId).in("id", ids),
  ) as unknown as ResultRow[];
  if (!rows.length) throw new ApiError("not_found", 404);
  rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));

  const settings = must(await admin.from("app_settings").select("*").single());
  const states = must(await admin.from("provider_state").select("platform, paused_until, page_paused_until")) as {
    platform: Platform; paused_until: string | null; page_paused_until: string | null;
  }[];
  const paused = new Set(states.filter((s) => future(s.paused_until)).map((s) => s.platform));

  let readPage: boolean = settings.tiktok_page_check_enabled && !states.some((s) => s.platform === "tiktok" && future(s.page_paused_until));

  const reply: CheckReply = { results: [], remaining: null, stopped: null };
  let performed = 0;
  const deadline = Date.now() + 5000; // well inside common serverless limits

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
      if ((row.method === "official_api" || row.method === "public_page") && age < settings.recheck_cooldown_seconds) {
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
          outcome = await verifier.check(row.username, { readPage });
        }
        if (!outcome.completed) {
          await refund();
          reply.remaining++;
        }
      }
    }

    if (outcome.pagePauseSeconds) readPage = false;
    if (outcome.pauseSeconds) paused.add(row.platform);
    if (outcome.pauseSeconds || outcome.pagePauseSeconds) {
      await pauseProvider(admin, row.platform, outcome);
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
