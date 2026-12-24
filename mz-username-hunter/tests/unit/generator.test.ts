import { describe, expect, it } from "vitest";
import { generate, generateSchema, isPattern, isPronounceable, type GenerateParams } from "@/lib/generator";
import { validateUsername } from "@/lib/platforms";

const make = (over: Partial<GenerateParams> = {}) =>
  generateSchema.parse({ platform: "tiktok", length: 4, style: "random", count: 50, letters: true, digits: true, ...over });
const names = (over: Partial<GenerateParams> = {}, seen?: Set<string>) =>
  generate(make(over), seen).candidates.map((c) => c.username);

describe("generator", () => {
  for (const platform of ["tiktok", "youtube", "snapchat"] as const)
    for (const length of [3, 4, 5, 6])
      for (const style of ["random", "pronounceable", "pattern"] as const)
        it(`${platform} ${length} ${style}: full batch, unique, valid`, () => {
          const symbols = platform === "tiktok" ? ["_", "."] : ["_", "-", "."];
          const out = names({ platform, length, style, count: 200, symbols });
          expect(out).toHaveLength(200);
          expect(new Set(out).size).toBe(200);
          for (const n of out) {
            expect(n).toHaveLength(length);
            expect(validateUsername(platform, n)).toBeNull();
            if (style === "pattern") expect(isPattern(n)).toBe(true);
            if (style === "pronounceable") expect(isPronounceable(n)).toBe(true);
          }
        });

  it("respects letters-only and digits-only", () => {
    expect(names({ digits: false }).every((n) => /^[a-z]+$/.test(n))).toBe(true);
    expect(names({ letters: false }).every((n) => /^[0-9]+$/.test(n))).toBe(true);
  });
  it("uses only / include / exclude / fixed positions together", () => {
    const out = names({ only: "mzkx7", include: "m", exclude: "x", slots: ["", "z"], count: 20 });
    expect(out.length).toBe(20);
    for (const n of out) expect(n).toMatch(/^[mzk7]z[mzk7]{2}$/);
    for (const n of out) expect(n).toContain("m");
  });
  it("includes symbols only when asked", () => {
    expect(names({ count: 200 }).some((n) => /[_.]/.test(n))).toBe(false);
    expect(names({ count: 200, symbols: ["_"] }).some((n) => n.includes("_"))).toBe(true);
  });
  it("lists a small space completely and reports exhaustion", () => {
    const r = generate(make({ length: 3, only: "ab", count: 50 }));
    expect(r.candidates).toHaveLength(8);
    expect(r.exhausted).toBe(true);
  });
  it("never repeats names already seen", () => {
    const seen = new Set(["aaa", "bbb", "aba"]);
    const out = names({ length: 3, only: "ab" }, seen);
    expect(out).toHaveLength(5);
    expect(out.some((n) => seen.has(n))).toBe(false);
  });
  it("returns nothing for impossible conditions", () => {
    expect(names({ platform: "snapchat", letters: false })).toEqual([]);
    expect(names({ slots: ["", "", "", "."] })).toEqual([]);
  });
  it("rejects bad input", () => {
    const bad = (o: object) => generateSchema.safeParse({ ...make(), ...o }).success;
    expect(bad({ letters: false, digits: false })).toBe(false);
    expect(bad({ symbols: ["-"] })).toBe(false);
    expect(bad({ include: "a", exclude: "a" })).toBe(false);
    expect(bad({ only: "abج" })).toBe(false);
    expect(bad({ length: 7 })).toBe(false);
    expect(bad({ count: 501 })).toBe(false);
  });
});

describe("platform rules", () => {
  it.each([
    ["tiktok", "ab_c", null], ["tiktok", "abc.", "bad_ending"], ["tiktok", "a-bc", "bad_characters"],
    ["tiktok", "1abc", null], ["tiktok", "a", "too_short"], ["tiktok", "a".repeat(25), "too_long"],
    ["youtube", "_abc", "bad_start"], ["youtube", "abc-", "bad_ending"], ["youtube", "a.bc", null], ["youtube", "ab", "too_short"],
    ["snapchat", "1abc", "must_start_with_letter"], ["snapchat", "a_b.c", "too_many_symbols"],
    ["snapchat", "abc-", "bad_ending"], ["snapchat", "ab-c", null], ["snapchat", "a".repeat(16), "too_long"],
  ] as const)("%s %s -> %s", (p, n, want) => expect(validateUsername(p, n)).toBe(want));
});
