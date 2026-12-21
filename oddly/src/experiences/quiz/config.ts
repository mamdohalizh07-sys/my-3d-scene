import { z } from "zod";
import type { L } from "@/lib/i18n";

const l = z.object({ ar: z.string().trim().min(1), en: z.string().trim().min(1) });

/** The data an admin writes to create a new playable experience without code. */
export const quizConfig = z.object({
  questions: z
    .array(
      z
        .object({ prompt: l, options: z.array(l).min(2).max(6), correct: z.number().int().min(0), note: l })
        .refine((q) => q.correct < q.options.length, { message: "correct is outside options", path: ["correct"] }),
    )
    .min(1)
    .max(30),
  /** Highest matching band wins; one must start at 0. */
  results: z
    .array(z.object({ from: z.number().min(0).max(100), headline: l, summary: l }))
    .min(1)
    .refine((r) => r.some((b) => b.from === 0), { message: "one result must have from: 0" }),
});
export type QuizConfig = z.infer<typeof quizConfig>;
/** What the browser gets: no answers. */
export type QuizContent = { questions: { prompt: L; options: L[] }[] };

export const quizContent = (config: unknown): QuizContent => ({
  questions: quizConfig.parse(config).questions.map(({ prompt, options }) => ({ prompt, options })),
});

export const quizTemplate: QuizConfig = {
  questions: [
    {
      prompt: { ar: "نص السؤال", en: "Question text" },
      options: [{ ar: "الخيار الأول", en: "First option" }, { ar: "الخيار الثاني", en: "Second option" }],
      correct: 0,
      note: { ar: "لماذا هذه هي الإجابة", en: "Why this is the answer" },
    },
  ],
  results: [
    { from: 0, headline: { ar: "عنوان النتيجة", en: "Result title" }, summary: { ar: "وصف النتيجة", en: "Result description" } },
  ],
};
