import { readFileSync } from "node:fs";
import path from "node:path";

/** Reads .env.local and refuses to run against anything but a local database. */
export function localEnv(): Record<string, string> {
  const text = readFileSync(path.resolve(__dirname, "../.env.local"), "utf8");
  const env = Object.fromEntries(text.split("\n").filter((l) => /^\w+=/.test(l)).map((l) => {
    const i = l.indexOf("=");
    return [l.slice(0, i), l.slice(i + 1).trim()];
  }));
  if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(env.NEXT_PUBLIC_SUPABASE_URL ?? "")) {
    throw new Error("These tests create and delete users: point .env.local at a local Supabase first.");
  }
  return env;
}
