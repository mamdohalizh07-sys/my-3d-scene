import type { CheckMethod, NameStatus, Platform } from "../platforms";

export type CheckReason =
  | "not_checked"
  // Final answers
  | "rule_violation"
  | "public_profile_exists"
  | "private_profile_exists"
  | "account_banned"
  | "no_public_profile"
  | "no_account_found"
  | "no_official_method"
  | "manual_available"
  | "manual_taken"
  // The check did not complete; an earlier answer must stay untouched
  | "rate_limited"
  | "blocked"
  | "network_error"
  | "unexpected_response"
  | "paused"
  | "disabled";

export interface CheckOutcome {
  status: NameStatus;
  method: CheckMethod;
  reason: CheckReason;
  /** False when the platform gave no usable answer. */
  completed: boolean;
  httpStatus?: number;
  /** Ask nothing more of this platform for this many seconds. */
  pauseSeconds?: number;
  /** The same, for the public-page step only. */
  pagePauseSeconds?: number;
}

export interface PlatformVerifier {
  platform: Platform;
  /** False = the check is local and never contacts the platform. */
  usesNetwork: boolean;
  check(username: string, opts?: { readPage?: boolean }): Promise<CheckOutcome>;
}
