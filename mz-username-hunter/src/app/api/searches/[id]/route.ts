import { ApiError, logActivity, must, route, uuidParam } from "@/lib/server/api";

export const DELETE = route<{ id: string }>({ name: "search_delete" }, async ({ user, db, admin, params }) => {
  const r = await db.rpc("delete_search", { p_search: uuidParam(params.id) });
  if (r.error) throw r.error;
  if (!must(r)) throw new ApiError("not_found", 404);
  await logActivity(admin, user.id, "search_delete");
});
