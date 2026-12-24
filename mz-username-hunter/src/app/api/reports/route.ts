import { z } from "zod";
import { PLATFORMS } from "@/lib/platforms";
import { body, fail, logActivity, must, rateLimit, route } from "@/lib/server/api";

const schema = z.object({
  type: z.enum(["wrong_result", "bug", "abuse", "upgrade_request", "other"]),
  platform: z.enum(PLATFORMS).nullish(),
  username: z.string().trim().max(30).nullish().transform((v) => v || null),
  message: z.string().trim().min(5).max(2000),
});

export const POST = route({ name: "report", perMinute: 5 }, async ({ req, user, admin }) => {
  const r = await body(req, schema);
  if (!(await rateLimit(`report-day:${user.id}`, 20, 86400))) return fail("too_many_requests", 429);
  must(await admin.from("reports").insert({ ...r, user_id: user.id }));
  await logActivity(admin, user.id, "report", { type: r.type });
});
