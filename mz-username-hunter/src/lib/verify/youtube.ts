import { validateUsername } from "../platforms";
import type { CheckOutcome, PlatformVerifier } from "./types";

/**
 * YouTube verifier, built on the official Data API: channels.list?forHandle
 * (developers.google.com/youtube/v3/docs/channels/list). One unit per name out
 * of the project's daily quota, 10,000 by default.
 *
 * A returned channel means the handle IS taken. No channel is not proof that it
 * is free: closed channels, reserved names and handles given up in the last 14
 * days look the same, so that answer stays "unconfirmed".
 */
export const YOUTUBE_API = "https://youtube.googleapis.com/youtube/v3/channels";

/** The daily quota comes back at midnight Pacific time. */
export function secondsToPacificMidnight(now = new Date()): number {
  const [h, m, s] = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Los_Angeles", timeStyle: "medium" }).format(now).split(":").map(Number);
  return 86_400 - (h * 3600 + m * 60 + s) + 60;
}

export function createYouTubeVerifier(
  opts: { apiKey?: string; endpoint?: string; fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): PlatformVerifier {
  const { apiKey, endpoint = YOUTUBE_API, fetchImpl = fetch, timeoutMs = 3000 } = opts;
  const incomplete = (reason: CheckOutcome["reason"], extra: Partial<CheckOutcome> = {}): CheckOutcome => ({
    status: "unconfirmed", method: "official_api", reason, completed: false, ...extra,
  });
  return {
    platform: "youtube",
    usesNetwork: true,
    async check(username) {
      if (validateUsername("youtube", username)) return { status: "invalid", method: "rules", reason: "rule_violation", completed: true };
      if (!apiKey) return incomplete("disabled");
      let res: Response;
      let json: { kind?: string; items?: unknown[]; error?: { errors?: { reason?: string }[]; details?: { reason?: string }[] } } | null;
      try {
        res = await fetchImpl(`${endpoint}?part=id&forHandle=${encodeURIComponent(`@${username}`)}`, {
          // In a header, so the key never lands in a logged address.
          headers: { accept: "application/json", "x-goog-api-key": apiKey },
          redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(timeoutMs),
        });
        json = await res.json().catch(() => null);
      } catch {
        return incomplete("network_error");
      }
      const httpStatus = res.status;
      if (httpStatus === 200 && json?.kind === "youtube#channelListResponse") {
        return json.items?.length
          ? { status: "taken", method: "official_api", reason: "public_profile_exists", completed: true, httpStatus }
          : { status: "unconfirmed", method: "official_api", reason: "no_account_found", completed: true, httpStatus };
      }
      const why = [...(json?.error?.errors ?? []), ...(json?.error?.details ?? [])].map((e) => e.reason ?? "");
      if (why.some((r) => /^(quotaExceeded|dailyLimitExceeded)/.test(r))) {
        return incomplete("rate_limited", { httpStatus, pauseSeconds: secondsToPacificMidnight() });
      }
      if (httpStatus === 429 || why.some((r) => /rate_?limit/i.test(r))) return incomplete("rate_limited", { httpStatus, pauseSeconds: 120 });
      // A wrong or restricted key: nothing will work until someone fixes it.
      if (httpStatus === 401 || httpStatus === 403 || why.includes("API_KEY_INVALID")) return incomplete("blocked", { httpStatus, pauseSeconds: 600 });
      return incomplete("unexpected_response", { httpStatus });
    },
  };
}
