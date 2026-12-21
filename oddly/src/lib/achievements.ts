import type { L } from "./i18n";

export type Achievement = { code: string; name: L; how: L; points: number };

export type AchievementStats = {
  completed: number;
  categories: number;
  owned: number;
  flags: string[];
};

type Rule = Achievement & { met: (s: AchievementStats) => boolean };

export const achievements: Rule[] = [
  { code: "first-step", points: 50, name: { ar: "الخطوة الأولى", en: "First Step" }, how: { ar: "أكمل تجربة واحدة", en: "Complete one experience" }, met: (s) => s.completed >= 1 },
  { code: "caught-swap", points: 75, name: { ar: "لا يُخدع مرتين", en: "Not Fooled Twice" }, how: { ar: "اكشف الرمز المبدَّل في تجربة الذاكرة", en: "Catch the swapped symbol in the memory experience" }, met: (s) => s.flags.includes("caught-swap") },
  { code: "storyteller", points: 25, name: { ar: "راوٍ بالفطرة", en: "Born Storyteller" }, how: { ar: "صدّق أربع ذكريات مزيّفة على الأقل", en: "Believe at least four false memories" }, met: (s) => s.flags.includes("false-memories") },
  { code: "human-clock", points: 100, name: { ar: "ساعة بشرية", en: "Human Clock" }, how: { ar: "سجّل 90 أو أكثر في «عشر ثوانٍ»", en: "Score 90 or more in Ten Seconds" }, met: (s) => s.flags.includes("perfect-time") },
  { code: "penrose", points: 50, name: { ar: "من زاوية واحدة", en: "One Angle Only" }, how: { ar: "أغلق المثلث المستحيل", en: "Close the impossible triangle" }, met: (s) => s.flags.includes("penrose") },
  { code: "case-closed", points: 100, name: { ar: "أُغلقت القضية", en: "Case Closed" }, how: { ar: "حدّد الفاعل والطريقة والدليل في «الغرفة 313»", en: "Name culprit, method and proof in Room 313" }, met: (s) => s.flags.includes("case-closed") },
  { code: "wanderer", points: 75, name: { ar: "عابر الأقسام", en: "Wanderer" }, how: { ar: "أكمل تجارب من ثلاثة أقسام", en: "Complete experiences in three sections" }, met: (s) => s.categories >= 3 },
  { code: "impossible", points: 200, name: { ar: "جرّبت المستحيل", en: "Experienced the Impossible" }, how: { ar: "أكمل تجربة من كل قسم", en: "Complete an experience in every section" }, met: (s) => s.categories >= 5 },
  { code: "collector", points: 50, name: { ar: "مقتني الغرائب", en: "Collector of Oddities" }, how: { ar: "امتلك تجربة مدفوعة", en: "Own a premium experience" }, met: (s) => s.owned >= 1 },
];

export const LEVEL_SIZE = 250;
export const levelOf = (earned: number) => ({
  level: Math.floor(earned / LEVEL_SIZE) + 1,
  into: earned % LEVEL_SIZE,
});
