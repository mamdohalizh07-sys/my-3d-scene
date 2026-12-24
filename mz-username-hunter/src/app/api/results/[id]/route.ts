import { z } from "zod";
import { ApiError, body, logActivity, must, route, uuidParam } from "@/lib/server/api";
import { RESULT_COLUMNS, type ResultRow } from "@/lib/types";

type P = { id: string };

/** Records what the user saw when trying the name in the platform's own app. */
export const PATCH = route<P>({ name: "manual" }, async ({ req, user, admin, params }) => {
  const { outcome } = await body(req, z.object({ outcome: z.enum(["available", "taken"]) }));
  const update = {
    status: outcome === "available" ? "available_confirmed" : "taken",
    method: "manual",
    reason: outcome === "available" ? "manual_available" : "manual_taken",
  };
  const row = (await admin.from("results")
    .update({ ...update, last_checked_at: new Date().toISOString() })
    .eq("id", uuidParam(params.id)).eq("user_id", user.id)
    .select(RESULT_COLUMNS).maybeSingle());
  if (row.error) throw row.error;
  if (!row.data) throw new ApiError("not_found", 404);
  const r = row.data as unknown as ResultRow;
  must(await admin.from("checks").insert({
    user_id: user.id, result_id: r.id, platform: r.platform, username: r.username, ...update,
  }));
  await logActivity(admin, user.id, "manual", { username: r.username, platform: r.platform, outcome });
  return { row: r };
});

export const DELETE = route<P>({ name: "result_delete", perMinute: 120 }, async ({ user, db, admin, params }) => {
  const rows = must(await db.from("results").delete().eq("id", uuidParam(params.id)).select("username, platform"));
  if (!rows.length) throw new ApiError("not_found", 404);
  await logActivity(admin, user.id, "result_delete", rows[0]);
});
