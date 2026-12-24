import type { Instrumentation } from "next";

/** Sends page-rendering failures to the admin error list too. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logError } = await import("./lib/server/log");
  // Path without its query, which could hold tokens.
  await logError(`render${context.routePath}`, error, { method: request.method, path: request.path.split("?")[0] });
};
