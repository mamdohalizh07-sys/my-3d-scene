import type { Answers, SavedState } from "@/experiences/types";

/** Guest storage. Every call tolerates blocked or full storage. */
function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

const stateKey = (slug: string) => `oddly:state:${slug}`;
const RESULTS = "oddly:results";
type GuestResults = Record<string, { score: number; answers: Answers }>;

export const readState = (slug: string) => read<SavedState>(stateKey(slug));
export const writeState = (slug: string, state: SavedState | null) => write(stateKey(slug), state);

export const readResults = () => read<GuestResults>(RESULTS) ?? {};
export const clearResults = () => write(RESULTS, null);
/** Keeps the best play per experience until the guest has an account. */
export function keepResult(slug: string, score: number, answers: Answers) {
  const all = readResults();
  if (!all[slug] || all[slug].score <= score) write(RESULTS, { ...all, [slug]: { score, answers } });
}
