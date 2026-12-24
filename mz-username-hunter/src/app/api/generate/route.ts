import { generateSchema } from "@/lib/generator";
import { ApiError, body, must, route } from "@/lib/server/api";
import { createSearch, generateNames } from "@/lib/server/generate";
import type { Plan } from "@/lib/server/session";

export const POST = route({ name: "generate", perMinute: 20 }, async ({ req, user, admin }) => {
  const p = await body(req, generateSchema);
  const plan = must(await admin.rpc("effective_plan", { p_user: user.id })) as unknown as Plan;
  if (p.count > plan.max_batch) throw new ApiError("batch_too_large", 400, { max: plan.max_batch });
  const { kept, ...reply } = await generateNames(admin, user.id, p, () => createSearch(admin, user.id, p, p.count));
  must(await admin.from("searches").update({ generated: kept.length }).eq("id", reply.searchId));
  kept.sort((a, b) => b.score - a.score || a.username.localeCompare(b.username));
  return { ...reply, results: kept };
});
