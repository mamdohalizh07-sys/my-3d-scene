import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { GenerateParams } from "../generator";
import { CHECK_BATCH, HUNT_MAX_CHECKED, RESULT_COLUMNS, type HuntReply, type HuntRow, type NoticeReason, type ResultRow } from "../types";
import { ApiError, must } from "./api";
import { checkResults } from "./check";
import { createSearch, generateNames } from "./generate";
import { logError } from "./log";

const HUNT_COLUMNS = "id, search_id, target, checked, found, status, ending, waiting, created_at, updated_at";
/** Small draws: little is left unchecked when the target is reached. */
const DRAW = 20;
/** One turn of work. Serverless functions have a short life, so a hunt is many turns. */
const TURN_MS = 18_000;
/** Longer than any turn: a worker that died gives the hunt back after this. */
const LEASE_SECONDS = 60;
const LIFETIME_MS = 86_400_000;

type Job = HuntRow & { user_id: string; params: GenerateParams };

export async function startHunt(admin: SupabaseClient, userId: string, params: GenerateParams, target: number) {
  const running = must(await admin.from("hunts").select("id").eq("user_id", userId).eq("status", "running")) as unknown[];
  if (running.length) throw new ApiError("hunt_running", 409);
  const search_id = await createSearch(admin, userId, params, 0);
  const r = await admin.from("hunts").insert({ user_id: userId, search_id, params, target });
  if (!r.error) return;
  await admin.from("searches").delete().eq("id", search_id);
  // Two taps at once: the database lets one through.
  if (r.error.code === "23505") throw new ApiError("hunt_running", 409);
  throw r.error;
}

/**
 * The user's newest hunt with the candidates it found. `db` acts as the user.
 * `recent` skips one that ended over a day ago; its names live in the library.
 */
export async function latestHunt(db: SupabaseClient, recent = false): Promise<HuntReply | null> {
  const [hunt] = must(await db.from("hunts").select(HUNT_COLUMNS).order("created_at", { ascending: false }).limit(1)) as unknown as HuntRow[];
  if (!hunt || (recent && hunt.status === "done" && Date.now() - Date.parse(hunt.updated_at) > 86_400_000)) return null;
  const rows = must(await db.from("results").select(`${RESULT_COLUMNS}, favorites(result_id)`).eq("search_id", hunt.search_id)
    .or("status.eq.available_confirmed,and(status.eq.unconfirmed,reason.eq.no_account_found)").not("last_checked_at", "is", null)
    .order("last_checked_at").limit(200)) as unknown as (ResultRow & { favorites: unknown })[];
  return {
    hunt,
    rows: rows.map(({ favorites, ...r }) => ({ ...r, is_favorite: Array.isArray(favorites) ? favorites.length > 0 : !!favorites })),
  };
}

const finish = async (admin: SupabaseClient, id: string, ending: string) =>
  must(await admin.from("hunts").update({ status: "done", ending, waiting: null, updated_at: new Date().toISOString() }).eq("id", id).eq("status", "running"));

/** Gives the hunt back; it may be picked up again after a while. */
const release = async (admin: SupabaseClient, id: string, seconds = 0, waiting: string | null = null) =>
  must(await admin.from("hunts").update({ lease_until: new Date(Date.now() + seconds * 1000).toISOString(), waiting }).eq("id", id));

/** Takes one hunt and works on it for one turn. Safe to call at any time, from anywhere. */
export async function workOnHunt(admin: SupabaseClient): Promise<boolean> {
  const [job] = must(await admin.rpc("claim_hunt", { p_seconds: LEASE_SECONDS })) as Job[];
  if (!job) return false;
  const until = Date.now() + TURN_MS;
  try {
    const { is_suspended } = must(await admin.from("profiles").select("is_suspended").eq("id", job.user_id).single());
    if (is_suspended) return await finish(admin, job.id, "stopped"), true;
    if (Date.now() - Date.parse(job.created_at) > LIFETIME_MS) return await finish(admin, job.id, "expired"), true;

    while (Date.now() < until) {
      // Counted from the saved names, so a turn that died loses nothing.
      const [now] = must(await admin.rpc("hunt_progress", { p_hunt: job.id })) as Job[];
      if (!now || now.status !== "running") return true;
      if (now.found >= now.target) return await finish(admin, job.id, "reached"), true;
      if (now.checked >= HUNT_MAX_CHECKED) return await finish(admin, job.id, "capped"), true;

      const open = must(await admin.from("results").select("id").eq("search_id", job.search_id).is("last_checked_at", null).limit(DRAW)) as { id: string }[];
      if (!open.length) {
        const drawn = await generateNames(admin, job.user_id, { ...job.params, count: DRAW }, async () => job.search_id);
        if (!drawn.kept.length) return await finish(admin, job.id, "exhausted"), true;
        open.push(...drawn.kept);
        const total = now.checked + drawn.kept.length;
        must(await admin.from("searches").update({ requested: total, generated: total }).eq("id", job.search_id));
      }
      const reply = await checkResults(admin, job.user_id, open.slice(0, CHECK_BATCH).map((r) => r.id), { background: true });
      const problem: NoticeReason | null | undefined = reply.results.find((r) => r.notice && !r.row.last_checked_at)?.notice;
      if (problem || reply.stopped === "busy") {
        must(await admin.rpc("hunt_progress", { p_hunt: job.id }));
        await release(admin, job.id, problem ? 60 : 8, problem ?? "busy");
        return true;
      }
    }
    await release(admin, job.id);
  } catch (e) {
    if (e instanceof ApiError && e.code !== "not_found") await finish(admin, job.id, e.code);
    else if (e instanceof ApiError) await release(admin, job.id); // its names were deleted meanwhile
    else {
      await logError("hunt", e, { hunt: job.id }, job.user_id);
      await release(admin, job.id, 300, "network_error");
    }
  }
  return true;
}
