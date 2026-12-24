import { ApiError, logActivity, must, route, uuidParam } from "@/lib/server/api";

type P = { id: string };

export const PUT = route<P>({ name: "favorite", perMinute: 120 }, async ({ user, db, admin, params }) => {
  const { error } = await db.from("favorites").insert({ user_id: user.id, result_id: uuidParam(params.id) });
  if (error?.code === "23505") return; // already saved
  if (error?.code === "23503") throw new ApiError("not_found", 404);
  if (error?.message.includes("favorites_limit")) throw new ApiError("favorites_limit", 409);
  if (error) throw error;
  const row = must(await db.from("results").select("username, platform").eq("id", params.id).single());
  await logActivity(admin, user.id, "favorite_add", row);
});

export const DELETE = route<P>({ name: "favorite", perMinute: 120 }, async ({ user, db, admin, params }) => {
  const gone = must(await db.from("favorites").delete().eq("result_id", uuidParam(params.id)).select("result_id"));
  if (gone.length) await logActivity(admin, user.id, "favorite_remove");
});
