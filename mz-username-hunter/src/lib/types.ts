import type { CheckMethod, NameStatus, Platform } from "./platforms";
import type { CheckReason } from "./verify/types";

export interface ResultRow {
  id: string;
  platform: Platform;
  username: string;
  score: number;
  status: NameStatus;
  method: CheckMethod;
  reason: CheckReason;
  last_checked_at: string | null;
  created_at: string;
  is_favorite?: boolean;
}

export type NoticeReason = CheckReason | "cooldown" | "kept_manual";
export interface CheckReply {
  results: { row: ResultRow; notice: NoticeReason | null; waitSeconds?: number }[];
  remaining: number | null;
  /** Why some names were left out: no quota, time to answer the browser, or our own pace limit. */
  stopped: "quota" | "time" | "busy" | null;
}
export const RESULT_COLUMNS = "id, platform, username, score, status, method, reason, last_checked_at, created_at";
export interface GuestCheckReply {
  status: NameStatus;
  reason: CheckReason;
  /** False when no usable answer came back. */
  completed: boolean;
}
/** Free checks a day for visitors without an account, per network. */
export const GUEST_CHECKS = 10;
/** Names per request; the browser sends larger selections in slices. */
export const CHECK_BATCH = 10;

/** How many candidates a background hunt may look for, and when it gives up. */
export const HUNT_TARGETS = [5, 10, 20, 50] as const;
export const HUNT_MAX_CHECKED = 2000;
export interface HuntRow {
  id: string; search_id: string; target: number; checked: number; found: number;
  status: "running" | "done"; ending: string | null; waiting: string | null; created_at: string; updated_at: string;
}
export interface HuntReply { hunt: HuntRow; rows: ResultRow[] }

/** Worth showing as "likely free": no account at all, or the user's own try worked. */
export const isLikelyFree = (r: { status: string; reason: string }) =>
  r.status === "available_confirmed" || (r.status === "unconfirmed" && r.reason === "no_account_found");
