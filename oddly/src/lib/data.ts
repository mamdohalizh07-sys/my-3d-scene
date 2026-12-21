import "server-only";
import { cache } from "react";
import { one, query } from "./db";
import type { CategoryId } from "./categories";
import type { EngineId, Result, SavedState } from "@/experiences/types";
import type { User } from "./auth";

export type Experience = {
  id: string; slug: string; category: CategoryId; engine: EngineId;
  access: "free" | "premium"; status: "draft" | "published" | "archived";
  title_ar: string; title_en: string; tagline_ar: string; tagline_en: string;
  description_ar: string; description_en: string;
  minutes: number; max_points: number; sort: number; config: unknown;
};

export type Product = {
  id: string; slug: string; kind: "experience" | "membership"; experience_id: string | null; duration_days: number | null;
  title_ar: string; title_en: string; description_ar: string; description_en: string;
  price_minor: number; currency: string; points_price: number | null; active: boolean; sort: number;
};

export type Order = {
  id: string; number: number; status: "pending" | "paid" | "cancelled"; method: "points" | "manual";
  amount_minor: number; currency: string; points: number; created_at: Date;
  title_ar: string; title_en: string;
};

export type Progress = {
  experience_id: string; slug: string; state: SavedState | null; best_score: number; plays: number;
  last_result: Result | null; completed_at: Date | null;
};

export const listExperiences = cache(() =>
  query<Experience>("select * from oddly.experiences where status = 'published' order by sort, created_at"),
);

/** Admins may open drafts to try them before publishing. */
export const getExperience = cache(async (slug: string, user: User | null) => {
  const e = await one<Experience>("select * from oddly.experiences where slug = $1", [slug]);
  return e && (e.status === "published" || user?.role === "admin") ? e : null;
});

export async function hasAccess(user: User | null, e: Pick<Experience, "id" | "access">) {
  if (e.access === "free") return true;
  if (!user) return false;
  if (user.role === "admin" || user.member_until) return true;
  return Boolean(await one("select 1 as ok from oddly.entitlements where user_id = $1 and experience_id = $2", [user.id, e.id]));
}

/** Only products that would actually unlock something. */
export type StoreProduct = Product & { experience_slug: string | null; category: CategoryId | null };
export const listProducts = () =>
  query<StoreProduct>(
    `select p.*, e.slug as experience_slug, e.category from oddly.products p
     left join oddly.experiences e on e.id = p.experience_id
     where p.active and (p.kind = 'membership' or e.status = 'published') order by p.sort, p.created_at`,
  );

export const listEntitlements = async (userId: string) =>
  new Set((await query<{ experience_id: string }>("select experience_id from oddly.entitlements where user_id = $1", [userId])).map((r) => r.experience_id));

export const listPending = async (userId: string) =>
  new Set((await query<{ product_id: string }>("select product_id from oddly.orders where user_id = $1 and status = 'pending'", [userId])).map((r) => r.product_id));

export const listProgress = (userId: string) =>
  query<Progress>(
    `select p.*, e.slug from oddly.progress p join oddly.experiences e on e.id = p.experience_id
     where p.user_id = $1 order by p.updated_at desc`,
    [userId],
  );

export const getProgress = (userId: string, experienceId: string) =>
  one<Progress>("select p.*, '' as slug from oddly.progress p where user_id = $1 and experience_id = $2", [userId, experienceId]);

export const listOrders = (userId: string) =>
  query<Order>(
    `select o.*, p.title_ar, p.title_en from oddly.orders o join oddly.products p on p.id = o.product_id
     where o.user_id = $1 order by o.created_at desc limit 50`,
    [userId],
  );

export const listUnlocked = async (userId: string) =>
  new Map((await query<{ code: string; unlocked_at: Date }>("select code, unlocked_at from oddly.user_achievements where user_id = $1", [userId])).map((r) => [r.code, r.unlocked_at]));

export type LedgerEntry = { id: string; delta: number; reason: string; ref: string; created_at: Date };
export const listLedger = (userId: string) =>
  query<LedgerEntry>("select id::text, delta, reason, ref, created_at from oddly.points_ledger where user_id = $1 order by id desc limit 12", [userId]);
