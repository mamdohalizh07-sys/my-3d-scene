import { z } from "zod";
import type { Result } from "../types";

export const illusionAnswers = z.object({
  line: z.number().min(0).max(1000),
  circle: z.number().min(0).max(1000),
  grey: z.number().min(0).max(255),
  penrose: z.boolean(),
});
/** What each slider should reach. */
export const TRUTH = { line: 200, circle: 30, grey: 128 };

export function scoreIllusion(input: unknown): Result {
  const a = illusionAnswers.parse(input);
  const off = (v: number, t: number) => (v - t) / t;
  const errors = { line: off(a.line, TRUTH.line), circle: off(a.circle, TRUTH.circle), grey: off(a.grey, TRUTH.grey) };
  const mark = (e: number) => Math.max(0, Math.round(100 - Math.abs(e) * 400));
  const marks = [mark(errors.line), mark(errors.circle), mark(errors.grey), a.penrose ? 100 : 0];
  const score = Math.round(marks.reduce((x, y) => x + y, 0) / 4);
  const pct = (e: number) => `${Math.abs(Math.round(e * 100))}%`;
  return {
    score,
    headline: score >= 85 ? { ar: "عين لا تُخدع", en: "An eye that won't be fooled" } : { ar: "عيناك ترويان قصة", en: "Your eyes tell stories" },
    summary: {
      ar: "أنت لا ترى العالم كما هو، بل ترى أفضل تخمين لدماغك عنه. كل خطأ هنا أثر لاختصار ذكي يخدمك طوال اليوم.",
      en: "You do not see the world as it is, but your brain's best guess about it. Every error here is the trace of a clever shortcut that serves you all day.",
    },
    meters: [
      { label: { ar: "الطول", en: "Length" }, value: marks[0] },
      { label: { ar: "الحجم", en: "Size" }, value: marks[1] },
      { label: { ar: "السطوع", en: "Brightness" }, value: marks[2] },
      { label: { ar: "المنظور", en: "Perspective" }, value: marks[3] },
    ],
    facts: [
      {
        ok: marks[0] >= 80,
        title: { ar: `انحرف الخط ${pct(errors.line)}`, en: `The line was off by ${pct(errors.line)}` },
        note: { ar: "اتجاه الأسهم في الأطراف يغيّر الطول الذي تراه: خداع مولر-لاير (1889).", en: "The direction of the arrowheads changes the length you see: the Müller-Lyer illusion (1889)." },
      },
      {
        ok: marks[1] >= 80,
        title: { ar: `انحرفت الدائرة ${pct(errors.circle)}`, en: `The circle was off by ${pct(errors.circle)}` },
        note: { ar: "تقيس عينك الدائرة بجيرانها لا بمفردها: خداع إبنغهاوس.", en: "Your eye measures the circle against its neighbours, not on its own: the Ebbinghaus illusion." },
      },
      {
        ok: marks[2] >= 80,
        title: { ar: `انحرف الرمادي ${pct(errors.grey)}`, en: `The grey was off by ${pct(errors.grey)}` },
        note: { ar: "الخلفية الداكنة تجعل اللون نفسه يبدو أفتح: التباين المتزامن.", en: "A dark background makes the same colour look lighter: simultaneous contrast." },
      },
      {
        ok: a.penrose,
        title: a.penrose ? { ar: "أغلقت المثلث المستحيل", en: "You closed the impossible triangle" } : { ar: "بقي المثلث مفتوحاً", en: "The triangle stayed open" },
        note: { ar: "الشكل ثلاثة أضلاع مفتوحة. من نقطة واحدة فقط في الكون يبدو مغلقاً: مثلث بنروز.", en: "The object is three open beams. From exactly one direction it appears closed: the Penrose triangle." },
      },
    ],
    flags: a.penrose ? ["penrose"] : [],
  };
}
