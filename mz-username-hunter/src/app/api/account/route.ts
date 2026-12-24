import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";
import { ApiError, body, logActivity, must, route } from "@/lib/server/api";

export const PATCH = route({ name: "account" }, async ({ req, user, db, admin }) => {
  const p = await body(req, z.object({ displayName: z.string().trim().max(60), locale: z.enum(["ar", "en"]) }));
  must(await db.from("profiles").update({ display_name: p.displayName, locale: p.locale }).eq("id", user.id));
  await logActivity(admin, user.id, "profile_update");
});

/** Deletes the login and, by cascade, every row that belongs to it. */
export const DELETE = route({ name: "account_delete", perMinute: 5, allowSuspended: true }, async ({ req, user, db, admin }) => {
  const { password } = await body(req, z.object({ password: z.string().min(1).max(200) }));
  const probe = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await probe.auth.signInWithPassword({ email: user.email, password });
  if (error) throw new ApiError("wrong_password", 403);
  if (user.isAdmin) {
    const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
    if ((count ?? 0) <= 1) throw new ApiError("last_admin", 409);
  }
  const del = await admin.auth.admin.deleteUser(user.id);
  if (del.error) throw del.error;
  await db.auth.signOut({ scope: "local" });
});
