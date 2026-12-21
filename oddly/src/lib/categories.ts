import type { L } from "./i18n";

export const categoryIds = ["mind", "mystery", "universe", "challenge", "impossible"] as const;
export type CategoryId = (typeof categoryIds)[number];

/** `name` stays Latin on purpose: these are the platform's five marks. */
export const categories: Record<CategoryId, { name: string; label: L; line: L }> = {
  mind: {
    name: "MIND",
    label: { ar: "تجارب نفسية", en: "Psychological experiences" },
    line: { ar: "عقلك يكذب عليك بلطف. تعال اكشفه.", en: "Your mind lies to you politely. Catch it." },
  },
  mystery: {
    name: "MYSTERY",
    label: { ar: "ألغاز وقضايا غامضة", en: "Puzzles and unsolved cases" },
    line: { ar: "الجميع يخفي شيئاً. واحد فقط هو الفاعل.", en: "Everyone hides something. Only one did it." },
  },
  universe: {
    name: "UNIVERSE",
    label: { ar: "عوالم خيالية", en: "Imaginary worlds" },
    line: { ar: "أماكن لا توجد إلا حين تنظر إليها.", en: "Places that exist only while you look at them." },
  },
  challenge: {
    name: "CHALLENGE",
    label: { ar: "تحديات تفاعلية", en: "Interactive challenges" },
    line: { ar: "بسيطة إلى أن تجرّبها.", en: "Simple, until you try." },
  },
  impossible: {
    name: "IMPOSSIBLE",
    label: { ar: "تجارب بصرية مستحيلة", en: "Impossible visuals" },
    line: { ar: "ما تراه أمامك لا يمكن أن يوجد.", en: "What you are looking at cannot exist." },
  },
};
