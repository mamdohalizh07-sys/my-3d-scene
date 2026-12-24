import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { localEnv } from "../local-env";

const env = localEnv();
const connect = (key: string) => createClient(env.NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false } });
const admin = connect(env.SUPABASE_SERVICE_ROLE_KEY);
const anon = connect(env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
interface U { id: string; db: SupabaseClient; result: string }
let a: U, b: U;

async function makeUser(): Promise<U> {
  const email = `rls-${randomUUID()}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: "Passw0rd123", email_confirm: true });
  if (error) throw error;
  const db = connect(env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  await db.auth.signInWithPassword({ email, password: "Passw0rd123" });
  const s = await admin.from("searches").insert({ user_id: data.user.id, platform: "tiktok", length: 4, style: "random", requested: 1 }).select("id").single();
  const h = await admin.from("hunts").insert({ user_id: data.user.id, search_id: s.data!.id, params: {}, target: 5, status: "done" });
  if (h.error) throw h.error;
  const r = await admin.rpc("store_results", { p_user: data.user.id, p_search: s.data!.id, p_platform: "tiktok", p_names: ["abcd"], p_scores: [1], p_limit: 1 });
  if (r.error) throw r.error;
  return { id: data.user.id, db, result: r.data[0].id };
}

beforeAll(async () => { [a, b] = await Promise.all([makeUser(), makeUser()]); });
afterAll(async () => { await Promise.all([a, b].map((u) => u && admin.auth.admin.deleteUser(u.id))); });

const OWN = ["searches", "results", "subscriptions", "checks", "favorites", "activity_log", "usage_daily", "reports", "hunts"];
const SERVER_ONLY = ["error_logs", "admin_audit_log", "app_settings", "provider_state", "rate_limits", "hunt_runner"];

describe("row level security", () => {
  it("creates a profile and a free subscription on sign-up", async () => {
    expect((await a.db.from("profiles").select("role")).data).toEqual([{ role: "user" }]);
    expect((await a.db.from("subscriptions").select("plan_id")).data).toEqual([{ plan_id: "free" }]);
  });
  it.each(OWN)("%s: users see only their own rows", async (table) => {
    const { data, error } = await a.db.from(table).select("user_id");
    expect(error).toBeNull();
    expect(data!.every((r) => r.user_id === a.id)).toBe(true);
    expect((await a.db.from(table).select("user_id").eq("user_id", b.id)).data).toEqual([]);
  });
  it.each([...OWN, "profiles", ...SERVER_ONLY])("%s: visitors cannot read it", async (table) => {
    expect((await anon.from(table).select("*").limit(1)).error).not.toBeNull();
  });
  it.each(SERVER_ONLY)("%s: users cannot read it", async (table) => {
    expect((await a.db.from(table).select("*").limit(1)).error).not.toBeNull();
  });
  it("visitors can read plans but nobody can edit them", async () => {
    expect((await anon.from("plans").select("id")).data).toHaveLength(3);
    expect((await a.db.from("plans").update({ daily_check_limit: 9999 }).eq("id", "free")).error).not.toBeNull();
  });
  it("users cannot promote, unsuspend or upgrade themselves", async () => {
    expect((await a.db.from("profiles").update({ role: "admin" }).eq("id", a.id)).error).not.toBeNull();
    expect((await a.db.from("profiles").update({ is_suspended: false }).eq("id", a.id)).error).not.toBeNull();
    expect((await a.db.from("subscriptions").update({ plan_id: "business" }).eq("user_id", a.id)).error).not.toBeNull();
    expect((await a.db.from("usage_daily").update({ checked: 0 }).eq("user_id", a.id)).error).not.toBeNull();
  });
  it("sign-up metadata cannot grant a role", async () => {
    const { data } = await admin.auth.admin.createUser({ email: `m-${randomUUID()}@example.com`, password: "Passw0rd123", user_metadata: { role: "admin", is_admin: true } });
    expect((await admin.from("profiles").select("role").eq("id", data.user!.id).single()).data).toEqual({ role: "user" });
    await admin.auth.admin.deleteUser(data.user!.id);
  });
  it("users cannot forge check results", async () => {
    expect((await a.db.from("results").update({ status: "available_confirmed" }).eq("id", a.result)).error).not.toBeNull();
    expect((await a.db.from("results").insert({ user_id: a.id, platform: "tiktok", username: "zzzz" })).error).not.toBeNull();
  });
  it("users cannot delete or favourite each other's rows", async () => {
    expect((await a.db.from("results").delete().eq("id", b.result).select()).data).toEqual([]);
    expect((await a.db.from("favorites").insert({ user_id: a.id, result_id: b.result })).error?.code).toBe("23503");
    expect((await a.db.from("favorites").insert({ user_id: b.id, result_id: b.result })).error).not.toBeNull();
    expect((await a.db.rpc("delete_search", { p_search: (await admin.from("searches").select("id").eq("user_id", b.id).single()).data!.id })).data).toBe(false);
  });
  it.each([
    ["consume_quota", { p_user: randomUUID(), p_kind: "check", p_amount: 1 }], ["refund_quota", { p_user: randomUUID(), p_kind: "check", p_amount: 1 }],
    ["hit_rate_limit", { p_key: "x", p_limit: 1, p_window_seconds: 60 }], ["admin_stats", {}], ["admin_list_users", { p_search: "", p_limit: 1, p_offset: 0 }],
    ["effective_plan", { p_user: randomUUID() }], ["store_results", { p_user: randomUUID(), p_search: randomUUID(), p_platform: "tiktok", p_names: [], p_scores: [], p_limit: 1 }],
    ["claim_hunt", { p_seconds: 1 }], ["hunt_progress", { p_hunt: randomUUID() }], ["wake_hunts", {}], ["forget_old_youtube_answers", {}],
  ])("%s is server-only", async (fn, args) => {
    expect((await a.db.rpc(fn, args)).error?.code).toBe("42501");
    expect((await anon.rpc(fn, args)).error?.code).toBe("42501");
  });
});

describe("limits", () => {
  it("quota survives parallel requests and grants partially", async () => {
    const calls = await Promise.all(Array.from({ length: 30 }, () => admin.rpc("consume_quota", { p_user: a.id, p_kind: "check", p_amount: 1 })));
    expect(calls.reduce((n, r) => n + r.data[0].granted, 0)).toBe(20);
    await admin.rpc("refund_quota", { p_user: a.id, p_kind: "check", p_amount: 3 });
    expect((await admin.rpc("consume_quota", { p_user: a.id, p_kind: "check", p_amount: 5 })).data[0]).toMatchObject({ granted: 3, used: 20, quota: 20 });
  });
  it("rate limiter blocks after the limit", async () => {
    const key = randomUUID();
    const r = await Promise.all(Array.from({ length: 6 }, () => admin.rpc("hit_rate_limit", { p_key: key, p_limit: 4, p_window_seconds: 86400 })));
    expect(r.filter((x) => x.data).length).toBe(4);
  });
  it("names are never stored twice for one user", async () => {
    const s = (await admin.from("searches").select("id").eq("user_id", a.id).single()).data!.id;
    const r = await admin.rpc("store_results", { p_user: a.id, p_search: s, p_platform: "tiktok", p_names: ["abcd", "efgh", "ijkl"], p_scores: [1, 1, 1], p_limit: 1 });
    expect(r.data.map((x: { username: string }) => x.username)).toEqual(["efgh"]);
  });
  it("favourites stop at the plan limit", async () => {
    await admin.from("plans").update({ max_favorites: 1 }).eq("id", "free");
    try {
      const ids = (await admin.from("results").select("id").eq("user_id", a.id)).data!.map((x) => x.id);
      expect((await a.db.from("favorites").insert({ user_id: a.id, result_id: ids[0] })).error).toBeNull();
      expect((await a.db.from("favorites").insert({ user_id: a.id, result_id: ids[1] })).error?.message).toContain("favorites_limit");
    } finally {
      await admin.from("plans").update({ max_favorites: 50 }).eq("id", "free");
    }
  });
  it("an expired paid period falls back to free", async () => {
    await admin.from("subscriptions").update({ plan_id: "pro", current_period_end: "2020-01-01" }).eq("user_id", b.id);
    expect((await admin.rpc("effective_plan", { p_user: b.id })).data.id).toBe("free");
    await admin.from("subscriptions").update({ current_period_end: null }).eq("user_id", b.id);
    expect((await admin.rpc("effective_plan", { p_user: b.id })).data.id).toBe("pro");
  });
  it("a personal check limit is for that user only, and users cannot set it", async () => {
    const limit = async (id: string) => (await admin.rpc("effective_plan", { p_user: id })).data.daily_check_limit;
    expect((await b.db.from("subscriptions").update({ check_limit_override: 9999 }).eq("user_id", b.id)).error).not.toBeNull();
    expect((await admin.from("subscriptions").update({ check_limit_override: 1000000 }).eq("user_id", b.id)).error).toBeNull();
    expect(await limit(b.id)).toBe(1000000);
    expect(await limit(a.id)).toBe(20);
    expect((await admin.rpc("consume_quota", { p_user: b.id, p_kind: "check", p_amount: 300 })).data[0]).toMatchObject({ granted: 300, quota: 1000000 });
    expect((await admin.from("plans").select("daily_check_limit").eq("id", "pro").single()).data).toEqual({ daily_check_limit: 200 });
  });
  it("a hunt goes to one worker at a time and one per user", async () => {
    const search_id = (await admin.from("searches").select("id").eq("user_id", a.id).limit(1).single()).data!.id;
    const row = { user_id: a.id, search_id, params: {}, target: 5 };
    expect((await a.db.from("hunts").insert(row)).error).not.toBeNull();
    expect((await admin.from("hunts").insert(row)).error).toBeNull();
    expect((await admin.from("hunts").insert(row)).error?.code).toBe("23505");
    const claims = await Promise.all(Array.from({ length: 5 }, () => admin.rpc("claim_hunt", { p_seconds: 60 })));
    expect(claims.flatMap((c) => c.data).filter((h) => h.user_id === a.id)).toHaveLength(1);
  });
  it("YouTube answers are forgotten before 30 days, the user's own notes are not", async () => {
    const old = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const base = { user_id: a.id, status: "taken", last_checked_at: old };
    await admin.from("results").insert([
      { ...base, platform: "youtube", username: "ytold", method: "official_api", reason: "public_profile_exists" },
      { ...base, platform: "youtube", username: "ytown", method: "manual", reason: "manual_taken" },
      { ...base, platform: "tiktok", username: "ytold", method: "official_api", reason: "public_profile_exists" },
    ]);
    expect((await admin.rpc("forget_old_youtube_answers")).error).toBeNull();
    const { data } = await admin.from("results").select("platform, username, status").eq("user_id", a.id).like("username", "yt%").order("platform").order("username");
    expect(data).toEqual([
      { platform: "tiktok", username: "ytold", status: "taken" },
      { platform: "youtube", username: "ytold", status: "unconfirmed" }, { platform: "youtube", username: "ytown", status: "taken" },
    ]);
  });
  it("deleting the login removes every trace", async () => {
    await admin.auth.admin.deleteUser(b.id);
    for (const table of OWN) expect((await admin.from(table).select("user_id").eq("user_id", b.id)).data).toEqual([]);
  });
});
