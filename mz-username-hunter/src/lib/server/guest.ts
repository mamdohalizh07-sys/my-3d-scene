import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import type { NextRequest } from "next/server";

/**
 * A daily-limit key for visitors without an account. The address itself is
 * never stored: only a keyed hash, in a row that expires after a day.
 */
export function visitorKey(headers: NextRequest["headers"], secret: string): string {
  // Netlify sets the first header itself. Elsewhere, the last forwarded entry
  // is the one added by the nearest proxy; earlier ones can be made up.
  const ip = (headers.get("x-nf-client-connection-ip") ?? headers.get("x-forwarded-for")?.split(",").at(-1) ?? "").trim();
  return createHmac("sha256", secret).update(network(ip)).digest("hex").slice(0, 32);
}

/** One home or phone owns a whole IPv6 /64, so count it as one visitor. */
export function network(ip: string): string {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (v4) return v4[1];
  if (isIP(ip) !== 6) return isIP(ip) ? ip : "unknown";
  const [head, tail] = ip.toLowerCase().split("%")[0].split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const full = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return full.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}
