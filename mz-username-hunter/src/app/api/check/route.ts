import { z } from "zod";
import { body, route } from "@/lib/server/api";
import { checkResults } from "@/lib/server/check";
import { CHECK_BATCH } from "@/lib/types";

export const maxDuration = 30;

const schema = z.object({ ids: z.array(z.uuid()).min(1).max(CHECK_BATCH) });

export const POST = route({ name: "check", perMinute: 40 }, async ({ req, user, admin }) => {
  const { ids } = await body(req, schema);
  return checkResults(admin, user.id, [...new Set(ids)]);
});
