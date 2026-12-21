import { z } from "zod";
import type { L } from "@/lib/i18n";
import type { Result } from "../types";

const worlds: { headline: L; summary: L }[] = [
  {
    headline: { ar: "أوريا، العالم المنضبط", en: "Oria, the Measured World" },
    summary: { ar: "عالم يتكرر فيه كل شروق بالدقة نفسها. سكانه لا يخافون الغد لأنهم يعرفونه، ويحسدون سراً كل ما يخطئ.", en: "A world where every sunrise repeats to the same precision. Its people do not fear tomorrow, because they know it, and they secretly envy anything that errs." },
  },
  {
    headline: { ar: "زِيفا، العالم المتبدّل", en: "Zeva, the Shifting World" },
    summary: { ar: "تتغيّر خرائطه كل ليلة. لا يصل فيه أحد إلى وجهته، لكن الجميع يعود بقصة.", en: "Its maps change every night. Nobody there ever reaches a destination, but everyone comes home with a story." },
  },
  {
    headline: { ar: "نُون، العالم الهادئ", en: "Noon, the Hushed World" },
    summary: { ar: "الصوت فيه مرئي، لذلك يهمس الجميع كي لا يفسدوا المشهد. أجمل مدنه تحت الماء.", en: "Sound is visible there, so everyone whispers to keep the view clear. Its loveliest cities are underwater." },
  },
];
const traits: L[] = [{ ar: "النظام", en: "Order" }, { ar: "الدهشة", en: "Wonder" }, { ar: "السكون", en: "Silence" }];
const order: L = { ar: "إجاباتك الخمس كتبت قوانين هذا العالم.", en: "Your five answers wrote this world's laws." };

export function scoreWorld(input: unknown): Result {
  const { picks } = z.object({ picks: z.array(z.number().int().min(0).max(2)).length(5) }).parse(input);
  const counts = [0, 1, 2].map((t) => picks.filter((p) => p === t).length);
  const world = counts.indexOf(Math.max(...counts));
  return {
    score: 100,
    ...worlds[world],
    meters: traits.map((label, i) => ({ label, value: counts[i] * 20 })),
    facts: [{ ok: true, title: { ar: "وُلد عالم جديد", en: "A new world was born" }, note: order }],
    flags: ["world-made"],
  };
}
