import "server-only";
import { getDb, type Db } from "./db";
import { achievements, type AchievementStats } from "./achievements";
import type { Experience, Product } from "./data";
import type { Result } from "@/experiences/types";

const lockUser = (t: Db, userId: string) => t.query("select id from oddly.users where id = $1 for update", [userId]);

/** Records a finished play. Points only ever cover the improvement over what was already paid out. */
export async function recordCompletion(userId: string, e: Experience, result: Result) {
  return (await getDb()).tx(async (t) => {
    await lockUser(t, userId);
    const [{ best_score }] = await t.query<{ best_score: number }>(
      `insert into oddly.progress(user_id, experience_id, best_score, plays, last_result, completed_at)
       values ($1, $2, $3, 1, $4::text::jsonb, now())
       on conflict (user_id, experience_id) do update set
         best_score = greatest(oddly.progress.best_score, excluded.best_score),
         plays = oddly.progress.plays + 1, last_result = excluded.last_result, state = null,
         completed_at = coalesce(oddly.progress.completed_at, now()), updated_at = now()
       returning best_score`,
      [userId, e.id, result.score, JSON.stringify(result)],
    );
    const [{ paid }] = await t.query<{ paid: number }>(
      "select coalesce(sum(delta), 0)::int as paid from oddly.points_ledger where user_id = $1 and reason = 'experience' and ref = $2",
      [userId, e.id],
    );
    const points = Math.max(0, Math.round((e.max_points * best_score) / 100) - paid);
    if (points) await credit(t, userId, points, "experience", e.id);
    const unlocked = await unlock(t, userId, result.flags);
    return { points, unlocked, best: best_score };
  });
}

const credit = (t: Db, userId: string, delta: number, reason: string, ref: string) =>
  t.query("insert into oddly.points_ledger(user_id, delta, reason, ref) values ($1, $2, $3, $4)", [userId, delta, reason, ref]);

async function unlock(t: Db, userId: string, flags: string[]) {
  const [row] = await t.query<{ completed: number; categories: number; owned: number }>(
    `select count(*)::int as completed, count(distinct e.category)::int as categories,
       (select count(*) from oddly.entitlements where user_id = $1)::int as owned
     from oddly.progress p join oddly.experiences e on e.id = p.experience_id
     where p.user_id = $1 and p.completed_at is not null`,
    [userId],
  );
  const stats: AchievementStats = { ...row, flags };
  const fresh: string[] = [];
  for (const a of achievements) {
    if (!a.met(stats)) continue;
    const added = await t.query("insert into oddly.user_achievements(user_id, code) values ($1, $2) on conflict do nothing returning code", [userId, a.code]);
    if (!added.length) continue;
    fresh.push(a.code);
    await credit(t, userId, a.points, "achievement", a.code);
  }
  return fresh;
}

async function grant(t: Db, userId: string, p: Product, orderId: string) {
  if (p.kind === "experience") {
    await t.query("insert into oddly.entitlements(user_id, experience_id, order_id) values ($1, $2, $3) on conflict do nothing", [userId, p.experience_id, orderId]);
  } else {
    await t.query(
      `insert into oddly.memberships(user_id, expires_at) values ($1, now() + make_interval(days => $2::int))
       on conflict (user_id) do update set expires_at = greatest(oddly.memberships.expires_at, now()) + make_interval(days => $2::int)`,
      [userId, p.duration_days],
    );
  }
  await unlock(t, userId, []);
}

export type PurchaseOutcome = "paid" | "requested" | "short" | "owned" | "gone";

/**
 * `points` settles at once. `manual` records a request that an admin confirms
 * after receiving the money by other means. An online payment provider plugs in
 * here: create the order as pending, and call `settleOrder` from its webhook.
 */
export async function purchase(userId: string, productId: string, method: "points" | "manual"): Promise<PurchaseOutcome> {
  return (await getDb()).tx(async (t) => {
    await lockUser(t, userId);
    const [p] = await t.query<Product>(
      `select p.* from oddly.products p left join oddly.experiences e on e.id = p.experience_id
       where p.id = $1 and p.active and (p.kind = 'membership' or e.status = 'published')`,
      [productId],
    );
    if (!p) return "gone";
    if (p.kind === "experience") {
      const owned = await t.query("select 1 as ok from oddly.entitlements where user_id = $1 and experience_id = $2", [userId, p.experience_id]);
      if (owned.length) return "owned";
    }
    if (method === "manual") {
      await t.query(
        `insert into oddly.orders(user_id, product_id, method, amount_minor, currency) values ($1, $2, 'manual', $3, $4)
         on conflict (user_id, product_id) where status = 'pending' do nothing`,
        [userId, p.id, p.price_minor, p.currency],
      );
      return "requested";
    }
    if (!p.points_price) return "gone";
    const [{ balance }] = await t.query<{ balance: number }>("select coalesce(sum(delta), 0)::int as balance from oddly.points_ledger where user_id = $1", [userId]);
    if (balance < p.points_price) return "short";
    // A cash request for the same thing is now pointless.
    await t.query("update oddly.orders set status = 'cancelled', resolved_at = now() where user_id = $1 and product_id = $2 and status = 'pending'", [userId, p.id]);
    const [order] = await t.query<{ id: string }>(
      `insert into oddly.orders(user_id, product_id, method, currency, points, status, resolved_at)
       values ($1, $2, 'points', $3, $4, 'paid', now()) returning id`,
      [userId, p.id, p.currency, p.points_price],
    );
    await credit(t, userId, -p.points_price, "purchase", order.id);
    await grant(t, userId, p, order.id);
    return "paid";
  });
}

export async function settleOrder(orderId: string, status: "paid" | "cancelled", adminId: string) {
  return (await getDb()).tx(async (t) => {
    const [order] = await t.query<{ user_id: string; product_id: string }>(
      "update oddly.orders set status = $2, resolved_at = now(), resolved_by = $3 where id = $1 and status = 'pending' returning user_id, product_id",
      [orderId, status, adminId],
    );
    if (!order || status === "cancelled") return;
    await lockUser(t, order.user_id);
    const [p] = await t.query<Product>("select * from oddly.products where id = $1", [order.product_id]);
    await grant(t, order.user_id, p, orderId);
  });
}

export async function adjustPoints(userId: string, delta: number, adminId: string) {
  return (await getDb()).tx(async (t) => {
    await lockUser(t, userId);
    const [{ balance }] = await t.query<{ balance: number }>("select coalesce(sum(delta), 0)::int as balance from oddly.points_ledger where user_id = $1", [userId]);
    if (balance + delta < 0) return false;
    await credit(t, userId, delta, "admin", adminId);
    return true;
  });
}
