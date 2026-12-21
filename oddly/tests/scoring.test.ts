import { describe, expect, it } from "vitest";
import { changeRounds, claimedSymbol, SYMBOLS, testWords, studyWords } from "@/experiences/memory/content";
import { scoreMemory } from "@/experiences/memory/score";
import { scoreTime } from "@/experiences/time/score";
import { scoreIllusion } from "@/experiences/illusion/score";
import { scoreCase } from "@/experiences/detective/score";
import { room313 } from "@/experiences/detective/content";
import { scoreWorld } from "@/experiences/world/score";
import { quizConfig, quizContent } from "@/experiences/quiz/config";
import { scoreQuiz } from "@/experiences/quiz/score";
import { seedExperiences } from "@/lib/db/seed";

const sure = (option: number) => ({ option, sure: true });
const perfect = {
  symbol: 0,
  words: testWords.map((w) => studyWords.some((s) => s.ar === w.ar)),
  scene: [1, 3, 1, 1].map(sure),
  changes: changeRounds.map((r) => r.before.findIndex((s, i) => JSON.stringify(s) !== JSON.stringify(r.after[i]))),
  culture: [2, 1, 1].map(sure),
  choice: 2,
};

describe("memory", () => {
  it("gives 100 when every answer is right", () => {
    const r = scoreMemory(perfect);
    expect(r.score).toBe(100);
    expect(r.facts.every((f) => f.ok)).toBe(true);
    expect(r.headline.en).toBe("The Archive");
    expect(r.meters[1].value).toBe(0);
  });
  it("recognises a mind that believed every planted memory", () => {
    const r = scoreMemory({ ...perfect, words: testWords.map(() => true), scene: [1, 0, 0, 1].map(sure), culture: [0, 0, 0].map(sure), choice: 0 });
    expect(r.headline.en).toBe("The Storyteller");
    expect(r.meters[1].value).toBe(100);
    expect(r.flags).toContain("false-memories");
  });
  it("separates confidence from accuracy", () => {
    const r = scoreMemory({ ...perfect, scene: [0, 3, 0, 0].map(sure), culture: [2, 0, 1].map(sure) });
    expect(r.headline.en).toBe("The Certain Witness");
    expect(r.meters[2].value).toBe(57);
  });
  it("differs in exactly one cell per change round, and always claims another symbol", () => {
    for (const r of changeRounds) expect(r.before.filter((s, i) => JSON.stringify(s) !== JSON.stringify(r.after[i]))).toHaveLength(1);
    for (let i = 0; i < SYMBOLS; i++) expect(claimedSymbol(i)).not.toBe(i);
  });
  it("rejects malformed answers", () => {
    expect(() => scoreMemory({})).toThrow();
    expect(() => scoreMemory({ ...perfect, words: [true] })).toThrow();
  });
});

describe("other engines", () => {
  it("time", () => {
    expect(scoreTime({ stops: [5, 10, 15] }).score).toBe(100);
    expect(scoreTime({ stops: [4, 8, 12] }).headline.en).toBe("Living ahead of time");
    expect(scoreTime({ stops: [60, 60, 60] }).score).toBe(0);
  });
  it("illusion", () => {
    expect(scoreIllusion({ line: 200, circle: 30, grey: 128, penrose: true }).score).toBe(100);
    expect(scoreIllusion({ line: 130, circle: 50, grey: 60, penrose: false }).score).toBe(0);
  });
  it("detective: proof counts only if that file was opened", () => {
    const right = { opened: [1, 0, 2, 3], culprit: 2, method: 1, proof: 1 };
    expect(scoreCase(right).score).toBe(100);
    expect(scoreCase({ ...right, opened: [0] }).score).toBe(70);
    expect(() => scoreCase({ ...right, opened: [0, 1, 2, 3, 4] })).toThrow();
    expect(room313.suspects[2].name.en).toBe("Dr. Nadia");
    expect(room313.evidence[1].title.en).toBe("Power report");
  });
  it("world follows the dominant trait", () => {
    expect(scoreWorld({ picks: [1, 1, 1, 0, 2] }).headline.en).toContain("Zeva");
    expect(() => scoreWorld({ picks: [1, -1, 1, 0, 2] })).toThrow();
  });
  it("quiz scores, and never sends answers to the browser", () => {
    const config = seedExperiences.find((e) => e.engine === "quiz")!.config;
    const { questions } = quizConfig.parse(config);
    expect(scoreQuiz(config, { picks: questions.map((q) => q.correct) }).score).toBe(100);
    expect(scoreQuiz(config, { picks: questions.map((q) => (q.correct + 1) % 3) }).score).toBe(0);
    expect(JSON.stringify(quizContent(config))).not.toMatch(/correct|note/);
  });
});
