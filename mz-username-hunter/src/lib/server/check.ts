import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { validateUsername, type Platform } from "../platforms";
import { RESULT_COLUMNS, type CheckReply, type GuestCheckReply, type ResultRow } from "../types";
import { createSnapchatVerifier } from "../verify/snapchat";
import { createTikTokVerifier } from "../verify/tiktok";
import { createYouTubeVerifier } from "../verify/youtube";
import type { CheckOutcome, PlatformVerifier } from "../verify/types";
import { ApiError, logActivity, must, rateLimit } from "./api";
import { logError } from "./log";

const verifiers: Record<Platform, PlatformVerifier> = {
  tiktok: createTikTokVerifier({ endpoint: process.env.TIKTOK_OEMBED_URL || undefined }),
  youtube: createYouTubeVerifier({ apiKey: process.env.YOUTUBE_API_KEY || undefined, endpoint: process.env.YOUTUBE_API_URL || undefined }),
  snapchat: createSnapchatVerifier(),
};
/** The admin's switch for each platform that is checked automatically. */
const isOn = (settings: Record<string, unknown>, p: Platform) => settings[`${p}_check_enabled`] !== false;

/** Names asked about at the same moment, per request. */
const PARALLEL = 5;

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

/** One check for a visitor. Same switches, pauses and limits as members. */
export async function checkAsGuest(admin: SupabaseClient, platform: Platform, username: string, takeTurn: () => Promise<boolean>): Promise<GuestCheckReply> {
  const reply = ({ status, reason, completed }: CheckOutcome): GuestCheckReply => ({ status, reason, completed });
  if (validateUsername(platform, username)) return { status: "invalid", reason: "rule_violation", completed: true };
  const [settingsR, stateR] = await Promise.all([
    admin.from("app_settings").select("*").single(),
    admin.from("provider_state").select("paused_until, page_paused_until").eq("platform", platform).single(),
  ]);
  const settings = must(settingsR);
  if (!isOn(settings, platform)) return reply(skipped("disabled"));
  const { paused_until, page_paused_until } = must(stateR);
  if (future(paused_until)) return reply(skipped("paused"));
  if (!(await takeTurn())) throw new ApiError("quota_guest", 429);
  // Visitors share at most half of the site's budget, so members always get through.
  const perMinute = settings.global_checks_per_minute;
  if (!(await rateLimit(`provider:${platform}:guests`, Math.floor(perMinute / 2))) || !(await rateLimit(`provider:${platform}`, perMinute))) {
    return reply(skipped("rate_limited"));
  }
  const outcome = await verifiers[platform].check(username, { readPage: settings.tiktok_page_check_enabled && !future(page_paused_until) });
  await pauseProvider(admin, platform, outcome);
  return reply(outcome);
}

/**
 * Checks the caller's own results, a few at a time. Quota and log rows are
 * handled once per call, not per name: the database is a long round trip away.
 */
export async function checkResults(admin: SupabaseClient, userId: string, ids: string[], opts: { background?: boolean } = {}): Promise<CheckReply> {
  const [rowsR, settingsR, statesR] = await Promise.all([
    admin.from("results").select(RESULT_COLUMNS).eq("user_id", userId).in("id", ids),
    admin.from("app_settings").select("*").single(),
    admin.from("provider_state").select("platform, paused_until, page_paused_until"),
  ]);
  const rows = must(rowsR) as unknown as ResultRow[];
  if (!rows.length) throw new ApiError("not_found", 404);
  rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  const settings = must(settingsR);
  const states = must(statesR) as { platform: Platform; paused_until: string | null; page_paused_until: string | null }[];
  const paused = new Set(states.filter((s) => future(s.paused_until)).map((s) => s.platform));
  let readPage: boolean = settings.tiktok_page_check_enabled && !states.some((s) => s.platform === "tiktok" && future(s.page_paused_until));

  const reply: CheckReply = { results: [], remaining: null, stopped: null };
  const done: { row: ResultRow; outcome: CheckOutcome; ms: number | null }[] = [];
  let queue: ResultRow[] = [];

  for (const row of rows) {
    const verifier = verifiers[row.platform];
    const age = row.last_checked_at ? (Date.now() - Date.parse(row.last_checked_at)) / 1000 : Infinity;
    if (!verifier.usesNetwork) done.push({ row, outcome: await verifier.check(row.username), ms: null });
    else if ((row.method === "official_api" || row.method === "public_page") && age < settings.recheck_cooldown_seconds) {
      reply.results.push({ row, notice: "cooldown", waitSeconds: Math.ceil(settings.recheck_cooldown_seconds - age) });
    } else if (!isOn(settings, row.platform)) reply.results.push({ row, notice: "disabled" });
    else if (paused.has(row.platform)) reply.results.push({ row, notice: "paused" });
    else queue.push(row);
  }

  if (queue.length) {
    const [q] = must(await admin.rpc("consume_quota", { p_user: userId, p_kind: "check", p_amount: queue.length })) as {
      granted: number; used: number; quota: number;
    }[];
    if (!q.granted && !done.length && !reply.results.length) throw new ApiError("quota_check", 429, { quota: q.quota });
    if (q.granted < queue.length) reply.stopped = "quota";
    queue = queue.slice(0, q.granted);
    reply.remaining = q.quota - q.used;

    let unused = q.granted;
    const deadline = Date.now() + 5000; // well inside common serverless limits
    const worker = async () => {
      while (queue.length) {
        if (Date.now() > deadline) {
          reply.stopped ??= "time";
          return;
        }
        const row = queue.shift()!;
        if (paused.has(row.platform)) continue;
        const pace = settings.global_checks_per_minute;
        // Hunts leave a quarter of the pace to people checking by hand.
        if ((opts.background && !(await rateLimit(`provider:${row.platform}:hunts`, Math.ceil(pace * 0.75))))
          || !(await rateLimit(`provider:${row.platform}`, pace))) {
          // Our own pace limit, not TikTok's: the browser waits and carries on.
          reply.stopped = "busy";
          queue = [];
          return;
        }
        const started = Date.now();
        const outcome = await verifiers[row.platform].check(row.username, { readPage });
        done.push({ row, outcome, ms: Date.now() - started });
        if (outcome.completed) unused--;
        // Several names may hit the same refusal; the first one records it.
        const news = (outcome.pauseSeconds && !paused.has(row.platform)) || (outcome.pagePauseSeconds && readPage);
        if (outcome.pauseSeconds) paused.add(row.platform);
        if (outcome.pagePauseSeconds) readPage = false;
        if (news) await pauseProvider(admin, row.platform, outcome);
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(PARALLEL, queue.length) }, worker));
    } finally {
      if (unused) must(await admin.rpc("refund_quota", { p_user: userId, p_kind: "check", p_amount: unused }));
    }
    reply.remaining += unused;
  }

  const now = new Date().toISOString();
  const save = async ({ row, outcome }: (typeof done)[number]): Promise<CheckReply["results"][number]> => {
    // No usable answer: whatever we knew before still stands.
    if (!outcome.completed) return { row, notice: outcome.reason };
    // "Nothing found" is weaker evidence than the user's own try in the app.
    if (row.method === "manual" && outcome.status === "unconfirmed") return { row, notice: "kept_manual" };
    const updated = must(await admin.from("results").update({
      status: outcome.status, method: outcome.method, reason: outcome.reason, last_checked_at: now,
    }).eq("id", row.id).select(RESULT_COLUMNS).single()) as unknown as ResultRow;
    return { row: updated, notice: null };
  };
  const [saved] = await Promise.all([
    Promise.all(done.map(save)),
    done.length ? admin.from("checks").insert(done.map(({ row, outcome, ms }) => ({
      user_id: userId, result_id: row.id, platform: row.platform, username: row.username,
      status: outcome.status, method: outcome.method, reason: outcome.reason,
      http_status: outcome.httpStatus ?? null, duration_ms: ms,
    }))).then(must) : null,
    logActivity(admin, userId, "check", { names: [...reply.results, ...done].map((r) => r.row.username), platform: rows[0].platform }),
  ]);
  reply.results.push(...saved);
  return reply;
}
