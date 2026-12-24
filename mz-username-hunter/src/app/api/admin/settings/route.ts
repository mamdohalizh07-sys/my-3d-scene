import { z } from "zod";
import { audit, body, must, route } from "@/lib/server/api";

const schema = z.object({
  tiktok_check_enabled: z.boolean(),
  youtube_check_enabled: z.boolean(),
  tiktok_page_check_enabled: z.boolean(),
  generation_enabled: z.boolean(),
  global_checks_per_minute: z.number().int().min(0).max(600),
  recheck_cooldown_seconds: z.number().int().min(10).max(86400),
});

export const PATCH = route({ name: "admin_settings", admin: true }, async ({ req, user, admin }) => {
  const p = await body(req, schema);
  must(await admin.from("app_settings").update({ ...p, updated_at: new Date().toISOString() }).eq("id", true));
  await audit(admin, user.id, "settings_update", "app_settings", p);
});
