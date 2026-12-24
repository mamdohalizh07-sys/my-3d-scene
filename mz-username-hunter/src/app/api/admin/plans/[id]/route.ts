import { z } from "zod";
import { ApiError, audit, body, must, route } from "@/lib/server/api";

const schema = z.object({
  name_ar: z.string().trim().min(1).max(60),
  name_en: z.string().trim().min(1).max(60),
  price_monthly: z.number().min(0).max(1_000_000).nullable(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  daily_generate_limit: z.number().int().min(0).max(1_000_000),
  daily_check_limit: z.number().int().min(0).max(100_000),
  max_batch: z.number().int().min(1).max(500),
  max_favorites: z.number().int().min(0).max(100_000),
  is_active: z.boolean(),
});

export const PATCH = route<{ id: string }>({ name: "admin_plan", admin: true }, async ({ req, user, admin, params }) => {
  const p = await body(req, schema);
  const rows = must(await admin.from("plans").update({ ...p, updated_at: new Date().toISOString() }).eq("id", params.id).select("id"));
  if (!rows.length) throw new ApiError("not_found", 404);
  await audit(admin, user.id, "plan_update", params.id, p);
});
