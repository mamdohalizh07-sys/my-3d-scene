// Username generator. Pure and dependency-free so the same code serves the
// guest trial in the browser and the saved searches on the server.
import { z } from "zod";
import { PLATFORMS, RULES, validateUsername } from "./platforms";

export const LENGTHS = [3, 4, 5, 6] as const;
export const STYLES = ["random", "pronounceable", "pattern"] as const;
export type Style = (typeof STYLES)[number];

const LETTERS = "abcdefghijklmnopqrstuvwxyz";
const DIGITS = "0123456789";
const VOWELS = "aeiouy";
/** Up to this many combinations we can list every possible name exactly. */
const ENUMERATION_LIMIT = 300_000;

const alnum = z
  .string()
  .max(36)
  .transform((s) => [...new Set(s.toLowerCase().replace(/[\s,،]/g, ""))].join(""))
  .refine((s) => /^[a-z0-9]*$/.test(s), "bad_characters");

export const generateSchema = z
  .object({
    platform: z.enum(PLATFORMS),
    length: z.number().int().min(3).max(6),
    style: z.enum(STYLES),
    count: z.number().int().min(1).max(500),
    letters: z.boolean(),
    digits: z.boolean(),
    symbols: z.array(z.string().length(1)).max(3).default([]),
    /** Build names from these letters/digits only. Empty = no restriction. */
    only: alnum.default(""),
    /** Every one of these must appear. */
    include: alnum.default(""),
    exclude: alnum.default(""),
    /** Fixed character per position, "" = free. */
    slots: z.array(z.string().max(1)).max(6).default([]),
  })
  .superRefine((p, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    const allowed = RULES[p.platform].symbols;
    if (!p.letters && !p.digits && !p.only) fail("no_characters");
    if (p.symbols.some((s) => !allowed.includes(s))) fail("symbol_not_allowed");
    if (p.include.length > p.length) fail("include_too_long");
    if ([...p.include].some((c) => p.exclude.includes(c))) fail("include_excluded");
    for (const c of p.slots) {
      if (c && !/^[a-z0-9]$/.test(c) && !allowed.includes(c)) fail("symbol_not_allowed");
    }
  });

export type GenerateParams = z.output<typeof generateSchema>;

export interface Candidate {
  username: string;
  score: number;
}
export interface GenerateResult {
  candidates: Candidate[];
  /** True when no further unseen name fits these conditions. */
  exhausted: boolean;
}

/** Uniform integer in [0, max) from the platform CSPRNG. */
export function cryptoInt(max: number): number {
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % max;
}

const PATTERNS: Record<number, string[]> = {
  3: ["aab", "aba", "abb", "aaa"],
  4: ["aabb", "abab", "abba", "aaab", "abbb", "aaba", "abaa", "aaaa"],
  5: ["ababa", "abcba", "aabaa", "aabbb", "aaabb", "abbba", "aaaab", "abbbb"],
  6: ["ababab", "abcabc", "aabbcc", "abccba", "aaabbb", "abbabb", "aabaab"],
};

export function isPattern(name: string): boolean {
  const seen = new Map<string, string>();
  let shape = "";
  for (const ch of name) {
    if (!seen.has(ch)) seen.set(ch, LETTERS[seen.size]);
    shape += seen.get(ch);
  }
  return (PATTERNS[name.length] ?? []).includes(shape);
}

/** Alternating consonants and vowels, optionally ending in one digit. */
export function isPronounceable(name: string): boolean {
  const core = name.replace(/[0-9]$/, "");
  if (core.length < 2 || !/^[a-z]+$/.test(core)) return false;
  const vowelAt = (i: number) => VOWELS.includes(core[i]);
  for (const start of [0, 1]) {
    let ok = true;
    for (let i = 0; i < core.length && ok; i++) {
      const wantVowel = (i + start) % 2 === 1;
      ok = wantVowel ? vowelAt(i) : !vowelAt(i) || core[i] === "y";
    }
    if (ok) return true;
  }
  return false;
}

/** Transparent 0-100 heuristic. It says nothing about availability. */
export function scoreName(name: string): number {
  let s = { 3: 60, 4: 45, 5: 32, 6: 22 }[name.length] ?? 10;
  if (/^[a-z]+$/.test(name)) s += 15;
  else if (/^[0-9]+$/.test(name)) s += 10;
  if (isPattern(name)) s += 15;
  if (isPronounceable(name)) s += 10;
  if (/[^a-z0-9]/.test(name)) s -= 15;
  return Math.max(0, Math.min(100, s));
}

export function generate(
  p: GenerateParams,
  seen: ReadonlySet<string> = new Set(),
  rand: (max: number) => number = cryptoInt,
): GenerateResult {
  const rules = RULES[p.platform];
  const not = (c: string) => !p.exclude.includes(c);
  const base = p.only || (p.letters ? LETTERS : "") + (p.digits ? DIGITS : "");
  // Required characters are always usable, even outside the chosen groups.
  const alphabet = [...new Set([...base, ...p.include])].filter(not);
  const symbols = p.style === "random" ? p.symbols : [];
  const slots = Array.from({ length: p.length }, (_, i) => p.slots[i] ?? "");
  const pick = <T,>(xs: readonly T[]) => xs[rand(xs.length)];

  const usable = (i: number): string[] => {
    if (slots[i]) return [slots[i]];
    return i === 0 && rules.startsWithLetter ? alphabet.filter((c) => /[a-z]/.test(c)) : alphabet;
  };
  const sets = slots.map((_, i) => usable(i));
  if (sets.some((s) => s.length === 0)) return { candidates: [], exhausted: true };

  const fits = (name: string) =>
    [...p.include].every((c) => name.includes(c)) &&
    (p.style !== "pattern" || isPattern(name)) &&
    (p.style !== "pronounceable" || isPronounceable(name)) &&
    slots.every((c, i) => !c || name[i] === c) &&
    // Double or leading dots are legal nowhere useful; never propose them.
    !/^\.|\.\./.test(name) &&
    validateUsername(p.platform, name) === null;

  const sample = (): string => {
    let chars: string[];
    if (p.style === "pattern") {
      const shape = pick(PATTERNS[p.length]);
      const map = new Map<string, string>();
      shape.split("").forEach((k, i) => slots[i] && map.set(k, slots[i]));
      const required = [...p.include].filter((c) => ![...map.values()].includes(c));
      for (const k of new Set(shape)) if (!map.has(k)) map.set(k, required.pop() ?? pick(alphabet));
      return [...shape].map((k) => map.get(k)!).join("");
    }
    if (p.style === "pronounceable") {
      const start = rand(2);
      const v = alphabet.filter((c) => VOWELS.includes(c));
      const c = alphabet.filter((x) => /[a-z]/.test(x) && (!VOWELS.includes(x) || x === "y"));
      const d = alphabet.filter((x) => /[0-9]/.test(x));
      chars = slots.map((s, i) => {
        if (s) return s;
        if (i === p.length - 1 && d.length && rand(4) === 0) return pick(d);
        const set = (i + start) % 2 ? v : c;
        return set.length ? pick(set) : pick(alphabet);
      });
    } else {
      chars = sets.map((s) => pick(s));
    }
    const free = slots.flatMap((s, i) => (s ? [] : [i]));
    for (const c of p.include) {
      if (chars.includes(c) || !free.length) continue;
      const [at] = free.splice(rand(free.length), 1);
      chars[at] = c;
    }
    // One symbol at most, in about half of the names.
    if (symbols.length && free.length && rand(2)) chars[pick(free)] = pick(symbols);
    return chars.join("");
  };

  const out = new Set<string>();
  const maxTries = p.count * 60 + 500;
  for (let t = 0; t < maxTries && out.size < p.count; t++) {
    const name = sample();
    if (!seen.has(name) && !out.has(name) && fits(name)) out.add(name);
  }

  let exhausted = false;
  if (out.size < p.count) {
    // Random draws ran dry: walk the whole space if it is small enough.
    const full = sets.map((s, i) => (slots[i] ? s : [...s, ...symbols]));
    const space = full.reduce((n, s) => n * s.length, 1);
    if (space <= ENUMERATION_LIMIT) {
      const rest: string[] = [];
      const symbolLimit = slots.filter((c) => c && !/[a-z0-9]/.test(c)).length + 1;
      const walk = (prefix: string, i: number, used: number) => {
        if (i === full.length) {
          if (!seen.has(prefix) && !out.has(prefix) && fits(prefix)) rest.push(prefix);
          return;
        }
        for (const c of full[i]) {
          const n = used + (/[a-z0-9]/.test(c) ? 0 : 1);
          if (n <= symbolLimit) walk(prefix + c, i + 1, n);
        }
      };
      walk("", 0, 0);
      exhausted = rest.length <= p.count - out.size;
      while (rest.length && out.size < p.count) {
        const i = rand(rest.length);
        out.add(rest[i]);
        rest[i] = rest[rest.length - 1];
        rest.pop();
      }
    }
  }

  const candidates = [...out].map((username) => ({ username, score: scoreName(username) }));
  candidates.sort((a, b) => b.score - a.score || a.username.localeCompare(b.username));
  return { candidates, exhausted };
}
