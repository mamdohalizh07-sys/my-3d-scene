import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Experience, Product } from "@/lib/data";
import type { Result } from "@/experiences/types";

/** Runs on the embedded database, or on real Postgres when TEST_DATABASE_URL points at an empty one. */
const dir = mkdtempSync(join(tmpdir(), "oddly-test-"));
process.env.PGLITE_DIR = join(dir, "db");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
process.env.ADMIN_EMAIL = "Boss@Example.com";
process.env.ADMIN_PASSWORD = "correct horse";

const { query, one } = await import("@/lib/db");
const { bootstrap } = await import("@/lib/db/bootstrap");
const { getDb } = await import("@/lib/db");
const game = await import("@/lib/game");
const { hashPassword, verifyPassword } = await import("@/lib/password");

const result = (score: number, flags: string[] = []): Result => ({ score, flags, headline: { ar: "", en: "" }, summary: { ar: "", en: "" }, meters: [], facts: [] });
const balance = async (id: string) => (await one<{ n: number }>("select coalesce(sum(delta),0)::int as n from oddly.points_ledger where user_id = $1", [id]))!.n;
let seq = 0;
const newUser = async () => (await one<{ id: string }>("insert into oddly.users(email,name,password_hash) values ($1,'t','x') returning id", [`u${Date.now()}-${seq++}@example.com`]))!.id;
const exp = async (slug: string) => (await one<Experience>("select * from oddly.experiences where slug = $1", [slug]))!;
const product = async (slug: string) => (await one<Product>("select * from oddly.products where slug = $1", [slug]))!;

beforeAll(async () => void (await getDb()), 60_000);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("bootstrap", () => {
  it("seeds once and stays put on the next start", async () => {
    const count = () => one<{ n: number }>("select count(*)::int as n from oddly.experiences");
    const before = await count();
    expect(before!.n).toBe(6);
    await bootstrap(await getDb());
    expect(await count()).toEqual(before);
  });
  it("stores config as real JSON", async () => {
    expect(typeof (await exp("the-intuition-trap")).config).toBe("object");
  });
  it("takes the admin address back from a squatter", async () => {
    await query("update oddly.users set role = 'member', password_hash = $1 where email = 'boss@example.com'", [await hashPassword("squatter1")]);
    await bootstrap(await getDb());
    const u = (await one<{ role: string; password_hash: string }>("select role, password_hash from oddly.users where email = 'boss@example.com'"))!;
    expect(u.role).toBe("admin");
    expect(await verifyPassword("squatter1", u.password_hash)).toBe(false);
    expect(await verifyPassword("correct horse", u.password_hash)).toBe(true);
  });
});

describe("points", () => {
  it("pays only for improvement, and each achievement once", async () => {
    const u = await newUser();
    const e = await exp("is-your-memory-lying"); // 300 points
    const first = await game.recordCompletion(u, e, result(50));
    expect(first).toMatchObject({ points: 150, unlocked: ["first-step"], best: 50 });
    expect(await game.recordCompletion(u, e, result(40))).toMatchObject({ points: 0, unlocked: [], best: 50 });
    expect(await game.recordCompletion(u, e, result(80))).toMatchObject({ points: 90, best: 80 });
    expect(await balance(u)).toBe(150 + 90 + 50);
  });
  it("does not double-pay simultaneous submissions", async () => {
    const u = await newUser();
    const e = await exp("ten-seconds"); // 200 points
    await Promise.all([1, 2, 3, 4].map(() => game.recordCompletion(u, e, result(100))));
    expect(await balance(u)).toBe(200 + 50);
  });
});

describe("store", () => {
  it("refuses without enough points, then sells exactly once under a race", async () => {
    const u = await newUser();
    const p = await product("room-313"); // 400 points
    expect(await game.purchase(u, p.id, "points")).toBe("short");
    await game.adjustPoints(u, 900, u);
    const outcomes = await Promise.all([1, 2, 3].map(() => game.purchase(u, p.id, "points")));
    expect(outcomes.sort()).toEqual(["owned", "owned", "paid"]);
    expect(await balance(u)).toBe(900 - 400 + 50); // collector achievement
  });
  it("unlocks a manual order only after the admin confirms, once", async () => {
    const u = await newUser();
    const p = await product("plus-month");
    expect(await game.purchase(u, p.id, "manual")).toBe("requested");
    expect(await game.purchase(u, p.id, "manual")).toBe("requested");
    const orders = await query<{ id: string }>("select id from oddly.orders where user_id = $1", [u]);
    expect(orders).toHaveLength(1);
    const member = () => one<{ days: number }>("select round(extract(epoch from expires_at - now()) / 86400)::int as days from oddly.memberships where user_id = $1", [u]);
    expect(await member()).toBeUndefined();
    await game.settleOrder(orders[0].id, "paid", u);
    await game.settleOrder(orders[0].id, "paid", u);
    expect((await member())!.days).toBe(30);
    await game.purchase(u, p.id, "manual");
    const next = (await one<{ id: string }>("select id from oddly.orders where user_id = $1 and status = 'pending'", [u]))!;
    await game.settleOrder(next.id, "paid", u);
    expect((await member())!.days).toBe(60);
  });
  it("never lets an adjustment push a balance below zero", async () => {
    const u = await newUser();
    expect(await game.adjustPoints(u, -1, u)).toBe(false);
    expect(await balance(u)).toBe(0);
  });
});
