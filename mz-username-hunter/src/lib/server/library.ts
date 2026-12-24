import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { PLATFORMS } from "../platforms";
import { RESULT_COLUMNS, type ResultRow } from "../types";
import { must } from "./api";

export const PAGE_SIZE = 50;

/** Filters shared by the library page and the export, straight from the URL. */
export const filterSchema = z.object({
  platform: z.enum(PLATFORMS).optional().catch(undefined),
  status: z.enum(["available_confirmed", "taken", "invalid", "unconfirmed", "unchecked"]).optional().catch(undefined),
  length: z.coerce.number().int().min(3).max(6).optional().catch(undefined),
  q: z.string().regex(/^[a-z0-9._-]{1,30}$/).optional().catch(undefined),
  sort: z.enum(["new", "score"]).catch("new"),
  search: z.uuid().optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10000).catch(1),
});
export type Filters = z.output<typeof filterSchema>;

export async function listResults(
  db: SupabaseClient, f: Filters, opts: { from: number; to: number; favorites?: boolean },
): Promise<{ rows: ResultRow[]; total: number }> {
  const join = opts.favorites ? "favorites!inner(created_at)" : "favorites(created_at)";
  let q = db.from("results").select(`${RESULT_COLUMNS}, ${join}`, { count: "exact" });
  if (f.platform) q = q.eq("platform", f.platform);
  if (f.status === "unchecked") q = q.is("last_checked_at", null);
  else if (f.status) q = q.eq("status", f.status).not("last_checked_at", "is", null);
  if (f.length) q = q.like("username", "_".repeat(f.length));
  if (f.q) q = q.like("username", `%${f.q.replace(/_/g, "\\_")}%`);
  if (f.search) q = q.eq("search_id", f.search);
  if (f.sort === "score") q = q.order("score", { ascending: false });
  const r = await q.order("created_at", { ascending: false }).order("id").range(opts.from, opts.to);
  if (r.error?.code === "PGRST103") return { rows: [], total: 0 }; // page past the end
  const rows = must(r) as unknown as (ResultRow & { favorites: unknown[] | object | null })[];
  return {
    total: r.count ?? 0,
    rows: rows.map(({ favorites, ...row }) => ({
      ...row, is_favorite: Array.isArray(favorites) ? favorites.length > 0 : Boolean(favorites),
    })),
  };
}
