import { z } from "zod";
import type { Result } from "../types";
import { quizConfig } from "./config";

export function scoreQuiz(config: unknown, input: unknown): Result {
  const { questions, results } = quizConfig.parse(config);
  const { picks } = z.object({ picks: z.array(z.number().int().min(0)).length(questions.length) }).parse(input);
  const right = questions.map((q, i) => picks[i] === q.correct);
  const score = Math.round((right.filter(Boolean).length / questions.length) * 100);
  const band = [...results].sort((a, b) => b.from - a.from).find((r) => score >= r.from)!;
  return {
    score,
    headline: band.headline,
    summary: band.summary,
    meters: [{ label: { ar: "إجابات صحيحة", en: "Correct answers" }, value: score }],
    facts: questions.map((q, i) => ({
      ok: right[i],
      title: { ar: `${q.prompt.ar} ← ${q.options[q.correct].ar}`, en: `${q.prompt.en} → ${q.options[q.correct].en}` },
      note: q.note,
    })),
    flags: [],
  };
}
