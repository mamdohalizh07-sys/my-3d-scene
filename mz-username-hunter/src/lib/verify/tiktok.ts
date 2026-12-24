import { validateUsername } from "../platforms";
import type { CheckOutcome, PlatformVerifier } from "./types";

/**
 * TikTok verifier, built on the documented oEmbed endpoint for creator
 * profiles (developers.tiktok.com/doc/embed-creator-profiles).
 *
 * What it can prove: a returned profile means the name IS taken.
 * What it cannot prove: "no profile" also covers private, under-age, banned
 * and reserved accounts, so that answer is always "unconfirmed".
 *
 * On 403/429 or a challenge page we stop and back off. No retries, no
 * proxies, no logins, no disguised user agent.
 */
export const TIKTOK_OEMBED = "https://www.tiktok.com/oembed";
const DEFAULT_PAUSE = 15 * 60;

export function createTikTokVerifier(
  opts: { endpoint?: string; fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): PlatformVerifier {
  const { endpoint = TIKTOK_OEMBED, fetchImpl = fetch, timeoutMs = 3000 } = opts;
  const incomplete = (reason: CheckOutcome["reason"], extra: Partial<CheckOutcome> = {}): CheckOutcome => ({
    status: "unconfirmed",
    method: "official_api",
    reason,
    completed: false,
    ...extra,
  });

  return {
    platform: "tiktok",
    usesNetwork: true,
    async check(username) {
      if (validateUsername("tiktok", username)) {
        return { status: "invalid", method: "rules", reason: "rule_violation", completed: true };
      }
      const url = `${endpoint}?url=${encodeURIComponent(`https://www.tiktok.com/@${username}`)}`;
      let res: Response;
      let body: string;
      try {
        res = await fetchImpl(url, {
          headers: { accept: "application/json", "user-agent": "MZUsernameHunter/1.0 (oEmbed client)" },
          redirect: "manual",
          cache: "no-store",
          signal: AbortSignal.timeout(timeoutMs),
        });
        body = await res.text();
      } catch {
        return incomplete("network_error");
      }

      const httpStatus = res.status;
      if (httpStatus === 429) {
        const after = Number(res.headers.get("retry-after"));
        const pauseSeconds = after > 0 ? Math.min(Math.max(after, 60), 3600) : DEFAULT_PAUSE;
        return incomplete("rate_limited", { httpStatus, pauseSeconds });
      }
      if (httpStatus === 401 || httpStatus === 403) {
        return incomplete("blocked", { httpStatus, pauseSeconds: DEFAULT_PAUSE });
      }

      let json: unknown;
      try {
        json = JSON.parse(body);
      } catch {
        // An HTML page where JSON was promised is most likely a challenge.
        return httpStatus === 200
          ? incomplete("blocked", { httpStatus, pauseSeconds: DEFAULT_PAUSE })
          : httpStatus === 404
            ? { status: "unconfirmed", method: "official_api", reason: "no_public_profile", completed: true, httpStatus }
            : incomplete("unexpected_response", { httpStatus });
      }

      if (httpStatus === 200) {
        const handle = profileHandle(json);
        if (handle === username) {
          return { status: "taken", method: "official_api", reason: "public_profile_exists", completed: true, httpStatus };
        }
        return incomplete("unexpected_response", { httpStatus });
      }
      if (httpStatus === 400 || httpStatus === 404) {
        return { status: "unconfirmed", method: "official_api", reason: "no_public_profile", completed: true, httpStatus };
      }
      return incomplete("unexpected_response", { httpStatus });
    },
  };
}

function profileHandle(json: unknown): string | null {
  const url = (json as { author_url?: unknown } | null)?.author_url;
  if (typeof url !== "string") return null;
  const m = /^https:\/\/www\.tiktok\.com\/@([^/?#]+)/.exec(url);
  try {
    return m ? decodeURIComponent(m[1]).toLowerCase() : null;
  } catch {
    return null;
  }
}
