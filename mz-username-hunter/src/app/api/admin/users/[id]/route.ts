import { z } from "zod";
import { ApiError, audit, body, must, route, uuidParam } from "@/lib/server/api";

type P = { id: string };
const schema = z.object({
  planId: z.string().max(30).optional(),
  role: z.enum(["user", "admin"]).optional(),
  suspended: z.boolean().optional(),
});

export const PATCH = route<P>({ name: "admin_user", admin: true }, async ({ req, user, admin, params }) => {
  const id = uuidParam(params.id);
  const p = await body(req, schema);
  // Prevents an admin from locking themselves out.
  if (id === user.id && (p.role || p.suspended !== undefined)) throw new ApiError("self_change", 409);
  if (p.planId) {
    const plan = await admin.from("plans").select("id").eq("id", p.planId).maybeSingle();
    if (!plan.data) throw new ApiError("bad_request");
    must(await admin.from("subscriptions").update({
      plan_id: p.planId, status: "active", source: "admin", current_period_end: null, updated_at: new Date().toISOString(),
    }).eq("user_id", id));
  }
  if (p.role || p.suspended !== undefined) {
    must(await admin.from("profiles").update({
      ...(p.role && { role: p.role }), ...(p.suspended !== undefined && { is_suspended: p.suspended }),
    }).eq("id", id));
  }
  await audit(admin, user.id, "user_update", id, p);
});

export const DELETE = route<P>({ name: "admin_user", admin: true }, async ({ user, admin, params }) => {
  const id = uuidParam(params.id);
  if (id === user.id) throw new ApiError("self_change", 409);
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) throw error;
  await audit(admin, user.id, "user_delete", id);
});
