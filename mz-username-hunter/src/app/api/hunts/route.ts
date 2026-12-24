import { after } from "next/server";
import { z } from "zod";
import { generateSchema } from "@/lib/generator";
import { RULES } from "@/lib/platforms";
import { ApiError, body, must, route } from "@/lib/server/api";
import { latestHunt, startHunt, workOnHunt } from "@/lib/server/hunts";
import { logError } from "@/lib/server/log";
import { getUsage } from "@/lib/server/usage";
import { HUNT_TARGETS } from "@/lib/types";

export const maxDuration = 60;

const schema = z.object({ params: generateSchema, target: z.literal(HUNT_TARGETS) });

export const GET = route({ name: "hunt-read", perMinute: 60 }, async ({ db, user }) => {
  const [latest, usage] = await Promise.all([latestHunt(db), getUsage(db, user.id)]);
  return { latest, left: { gen: usage.genLeft, check: usage.checkLeft } };
});

export const POST = route({ name: "hunt-start", perMinute: 6 }, async ({ req, user, db, admin }) => {
  const { params, target } = await body(req, schema);
  if (!RULES[params.platform].autoCheck) throw new ApiError("bad_request");
  await startHunt(admin, user.id, params, target);
  // The first turn starts at once; the database wakes us for the next ones.
  after(() => workOnHunt(admin).catch((e) => logError("hunt", e)));
  return { latest: await latestHunt(db) };
});

export const DELETE = route({ name: "hunt-stop" }, async ({ user, db, admin }) => {
  must(await admin.from("hunts").update({ status: "done", ending: "stopped", waiting: null }).eq("user_id", user.id).eq("status", "running"));
  return { latest: await latestHunt(db) };
});
