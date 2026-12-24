/**
 * Reads whether a name is in use from the public profile page. This is NOT an
 * official API: TikTok may change or refuse it at any time, so callers must
 * treat a failure as "no extra information" and fall back.
 *
 * Only three fields are read (the status code, its message and the handle); nothing else on
 * the page is kept. One request, an honest user agent, no login, no proxy, no
 * challenge solving. A refusal means stop.
 */
export type PageAnswer =
  | { kind: "public" | "private" | "banned" | "missing"; httpStatus: number }
  | { kind: "unknown"; httpStatus?: number; pauseSeconds?: number };

const FOUND = 0;
const MISSING = 10221;
const PRIVATE = 10222;
const PAUSE = 30 * 60;

export async function readProfilePage(username: string, opts: { origin: string; fetchImpl?: typeof fetch; timeoutMs?: number }): Promise<PageAnswer> {
  const { origin, fetchImpl = fetch, timeoutMs = 3000 } = opts;
  let res: Response;
  let html: string;
  try {
    res = await fetchImpl(`${origin}/@${encodeURIComponent(username)}`, {
      headers: { accept: "text/html", "user-agent": "MZUsernameHunter/1.0" },
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    html = await res.text();
  } catch {
    return { kind: "unknown" };
  }
  const httpStatus = res.status;
  if (httpStatus === 429) {
    const after = Number(res.headers.get("retry-after"));
    return { kind: "unknown", httpStatus, pauseSeconds: after > 0 ? Math.min(Math.max(after, 60), 3600) : PAUSE };
  }
  if (httpStatus === 401 || httpStatus === 403) return { kind: "unknown", httpStatus, pauseSeconds: PAUSE };
  if (httpStatus !== 200) return { kind: "unknown", httpStatus };

  const data = /<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/.exec(html)?.[1];
  // Without the page data this is a challenge or a new layout. Either way, stop.
  if (!data) return { kind: "unknown", httpStatus, pauseSeconds: PAUSE };
  try {
    const detail = JSON.parse(data).__DEFAULT_SCOPE__?.["webapp.user-detail"];
    const handle = detail?.userInfo?.user?.uniqueId;
    const same = typeof handle === "string" && handle.toLowerCase() === username;
    if (detail?.statusCode === FOUND && same) return { kind: "public", httpStatus };
    if (detail?.statusCode === PRIVATE && same) return { kind: "private", httpStatus };
    if (detail?.statusCode === MISSING && !handle) {
      // Same code as "no such account", but a banned account still holds its name.
      return { kind: /banned/i.test(String(detail.statusMsg ?? "")) ? "banned" : "missing", httpStatus };
    }
  } catch {
    // Falls through: unreadable data proves nothing.
  }
  return { kind: "unknown", httpStatus };
}
