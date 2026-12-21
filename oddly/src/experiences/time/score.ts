import { z } from "zod";
import type { Result } from "../types";

export const TARGETS = [5, 10, 15];
/** Arabic counts 3-10 with a plural noun and 11+ with a singular one. */
const seconds = (n: number) => `${n} ${n > 10 ? "ثانية" : "ثوانٍ"}`;
export const timeAnswers = z.object({ stops: z.array(z.number().min(0).max(600)).length(3) });

export function scoreTime(input: unknown): Result {
  const { stops } = timeAnswers.parse(input);
  const rounds = stops.map((s, i) => ({ s, target: TARGETS[i], error: (s - TARGETS[i]) / TARGETS[i] }));
  const marks = rounds.map((r) => Math.max(0, Math.round(100 - Math.abs(r.error) * 300)));
  const score = Math.round(marks.reduce((a, b) => a + b, 0) / 3);
  const drift = rounds.reduce((a, r) => a + r.error, 0) / 3;
  const steady = Math.abs(drift) < 0.04;
  const fast = drift < 0;
  return {
    score,
    headline: steady
      ? { ar: "ساعة بشرية", en: "Human clock" }
      : fast
        ? { ar: "تعيش قبل الوقت", en: "Living ahead of time" }
        : { ar: "الوقت يهرب منك", en: "Time slips past you" },
    summary: steady
      ? { ar: "ساعتك الداخلية قريبة من الحقيقية على نحو مدهش.", en: "Your inner clock runs remarkably close to the real one." }
      : fast
        ? { ar: "تضغط قبل الأوان: ساعتك الداخلية تدق أسرع من ساعة الحائط.", en: "You stop too early: your inner clock ticks faster than the one on the wall." }
        : { ar: "تضغط بعد الأوان: ثوانيك أطول من الثواني الحقيقية.", en: "You stop too late: your seconds are longer than real ones." },
    meters: marks.map((value, i) => ({ label: { ar: `جولة ${seconds(TARGETS[i])}`, en: `${TARGETS[i]}-second round` }, value })),
    facts: rounds.map((r, i) => ({
      ok: marks[i] >= 70,
      title: { ar: `${r.s.toFixed(2)} من ${seconds(r.target)}`, en: `${r.s.toFixed(2)} of ${r.target} seconds` },
      note:
        i === 1
          ? { ar: "كان النبض على الشاشة أسرع من الثانية عمداً ليسحب عدّك معه.", en: "The pulse on screen was deliberately faster than a second, to drag your count along." }
          : i === 2
            ? { ar: "كلما طالت المدة تراكم الخطأ الصغير في كل ثانية.", en: "The longer the wait, the more each second's small error adds up." }
            : { ar: "جولة هادئة لقياس ساعتك الداخلية دون تشويش.", en: "A quiet round, to read your inner clock without noise." },
    })),
    flags: score >= 90 ? ["perfect-time"] : [],
  };
}
