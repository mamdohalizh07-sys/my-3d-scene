import { z } from "zod";
import { ApiError, audit, body, must, route, uuidParam } from "@/lib/server/api";

const schema = z.object({
  status: z.enum(["open", "in_progress", "resolved", "dismissed"]),
  admin_note: z.string().trim().max(2000),
});

export const PATCH = route<{ id: string }>({ name: "admin_report", admin: true }, async ({ req, user, admin, params }) => {
  const p = await body(req, schema);
  const rows = must(await admin.from("reports").update({ ...p, updated_at: new Date().toISOString() })
    .eq("id", uuidParam(params.id)).select("id"));
  if (!rows.length) throw new ApiError("not_found", 404);
  await audit(admin, user.id, "report_update", params.id, { status: p.status });
});
