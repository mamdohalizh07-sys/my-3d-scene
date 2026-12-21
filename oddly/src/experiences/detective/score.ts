import { z } from "zod";
import type { Result } from "../types";

const NADIA = 2;
const CARD = 1;
const POWER_REPORT = 1;

export const caseAnswers = z.object({
  opened: z.array(z.number().int().min(0).max(5)).max(4),
  culprit: z.number().int().min(0).max(3),
  method: z.number().int().min(0).max(2),
  proof: z.number().int().min(0).max(5),
});

export function scoreCase(input: unknown): Result {
  const a = caseAnswers.parse(input);
  const who = a.culprit === NADIA;
  const how = a.method === CARD;
  const proof = a.proof === POWER_REPORT && a.opened.includes(POWER_REPORT);
  const score = (who ? 50 : 0) + (how ? 20 : 0) + (proof ? 30 : 0);
  return {
    score,
    headline: who
      ? proof
        ? { ar: "أُغلقت القضية", en: "Case closed" }
        : { ar: "الفاعل صحيح، والدليل ناقص", en: "Right culprit, thin proof" }
      : { ar: "بريء خلف القضبان", en: "An innocent behind bars" },
    summary: {
      ar: "قالت د. نادية إنها نزلت بالمصعد عند 11:15، لكن المصاعد كانت متوقفة منذ 11:10. لم تنزل أصلاً: أخذت بطاقة سمير الضائعة، ودخلت الغرفة المجاورة على ضوء شمعدان غرفتها.",
      en: "Dr. Nadia said she took the lift at 11:15, but the lifts had been dead since 11:10. She never went down: she had picked up Samir's missing card and entered the room next door by the light of her own candlestick.",
    },
    meters: [
      { label: { ar: "الفاعل", en: "Culprit" }, value: who ? 100 : 0 },
      { label: { ar: "الطريقة", en: "Method" }, value: how ? 100 : 0 },
      { label: { ar: "الدليل الحاسم", en: "Decisive proof" }, value: proof ? 100 : 0 },
    ],
    facts: [
      { ok: who, title: { ar: "الفاعل: د. نادية", en: "Culprit: Dr. Nadia" }, note: { ar: "الشمع والشمعدان المفقود من غرفتها يضعانها داخل 313.", en: "The wax and the candlestick missing from her room place her inside 313." } },
      { ok: how, title: { ar: "الطريقة: البطاقة المفقودة", en: "Method: the missing card" }, note: { ar: "القفل سليم وسجله يذكر بطاقة سمير، وسمير كان في القبو مع الطاهي.", en: "The lock was intact and its log names Samir's card, while Samir was in the basement with the cook." } },
      { ok: proof, title: { ar: "الدليل: تقرير الكهرباء", en: "Proof: the power report" }, note: { ar: "وحده يثبت أن روايتها مستحيلة. كذب ليلى وكريم كان لأسباب أخرى.", en: "It alone proves her story impossible. Layla and Karim lied for other reasons." } },
    ],
    flags: who && how && proof ? ["case-closed"] : [],
  };
}
