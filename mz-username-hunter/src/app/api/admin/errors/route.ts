import { z } from "zod";
import { audit, body, must, route } from "@/lib/server/api";

/** Marks one error, or all open errors, as resolved. */
export const PATCH = route({ name: "admin_errors", admin: true }, async ({ req, user, admin }) => {
  const { id } = await body(req, z.object({ id: z.number().int().positive().nullable() }));
  let q = admin.from("error_logs").update({ resolved_at: new Date().toISOString() }).is("resolved_at", null);
  if (id) q = q.eq("id", id);
  must(await q);
  await audit(admin, user.id, "errors_resolve", id ? String(id) : "all");
});
