// Username rules per platform. Pure module: used by browser, server and tests.
// If a platform changes its rules, this is the only file to edit.

export const PLATFORMS = ["tiktok", "youtube", "snapchat"] as const;
export type Platform = (typeof PLATFORMS)[number];

export type NameStatus = "available_confirmed" | "taken" | "invalid" | "unconfirmed";
export type CheckMethod = "rules" | "official_api" | "public_page" | "manual" | "none";

export type RuleViolation =
  | "too_short"
  | "too_long"
  | "bad_characters"
  | "must_start_with_letter"
  | "bad_start"
  | "bad_ending"
  | "too_many_symbols";

export interface PlatformRules {
  label: string;
  minLength: number;
  maxLength: number;
  symbols: readonly string[];
  startsWithLetter: boolean;
  /** Characters the name may not end with. */
  forbiddenEnd: readonly string[];
  /** Characters the name may not begin with. */
  forbiddenStart?: readonly string[];
  maxSymbols: number;
  /** Whether an official endpoint exists that can prove a name is taken. */
  autoCheck: boolean;
  profileUrl: (name: string) => string;
}

export const RULES: Record<Platform, PlatformRules> = {
  tiktok: {
    label: "TikTok",
    minLength: 2,
    maxLength: 24,
    symbols: ["_", "."],
    startsWithLetter: false,
    forbiddenEnd: ["."],
    maxSymbols: Infinity,
    autoCheck: true,
    profileUrl: (n) => `https://www.tiktok.com/@${encodeURIComponent(n)}`,
  },
  // Handles: support.google.com/youtube/answer/11585688
  youtube: {
    label: "YouTube",
    minLength: 3,
    maxLength: 30,
    symbols: ["_", "-", "."],
    startsWithLetter: false,
    forbiddenStart: ["_", "-", "."],
    forbiddenEnd: ["_", "-", "."],
    maxSymbols: Infinity,
    autoCheck: true,
    profileUrl: (n) => `https://www.youtube.com/@${encodeURIComponent(n)}`,
  },
  snapchat: {
    label: "Snapchat",
    minLength: 3,
    maxLength: 15,
    symbols: ["_", "-", "."],
    startsWithLetter: true,
    forbiddenEnd: ["_", "-", "."],
    maxSymbols: 1,
    autoCheck: false,
    profileUrl: (n) => `https://www.snapchat.com/add/${encodeURIComponent(n)}`,
  },
};

export function validateUsername(platform: Platform, name: string): RuleViolation | null {
  const r = RULES[platform];
  if (name.length < r.minLength) return "too_short";
  if (name.length > r.maxLength) return "too_long";
  let symbols = 0;
  for (const ch of name) {
    if (/[a-z0-9]/.test(ch)) continue;
    if (!r.symbols.includes(ch)) return "bad_characters";
    symbols++;
  }
  if (r.startsWithLetter && !/^[a-z]/.test(name)) return "must_start_with_letter";
  if (r.forbiddenStart?.includes(name[0])) return "bad_start";
  if (r.forbiddenEnd.includes(name[name.length - 1])) return "bad_ending";
  if (symbols > r.maxSymbols) return "too_many_symbols";
  return null;
}
