import "server-only";
import type { L } from "@/lib/i18n";

export type Star = { name: L; story: L; question: L; choices: L[] };
export type WorldContent = { opening: L; stars: Star[] };

/** Choice order is always: order, wonder, silence. See score.ts. */
export const deadStars: WorldContent = {
  opening: {
    ar: "هنا تُحفظ النجوم بعد أن تنطفئ. لكل نجمة سؤال أخير لم يجبه أحد. أجب عن الخمسة، وسيولد من إجاباتك عالم جديد.",
    en: "Stars are kept here after they burn out. Each holds a last question nobody answered. Answer all five, and a new world will be born from what you say.",
  },
  stars: [
    {
      name: { ar: "أوّل", en: "First" },
      story: { ar: "كانت أول نجمة أضاءت، فلم يكن هناك من يراها.", en: "She was the first star to shine, so there was no one to see her." },
      question: { ar: "ماذا يأتي أولاً في عالمك؟", en: "What comes first in your world?" },
      choices: [{ ar: "قانون لا يُكسر", en: "A law that cannot be broken" }, { ar: "سؤال بلا جواب", en: "A question with no answer" }, { ar: "بحر ساكن", en: "A motionless sea" }],
    },
    {
      name: { ar: "الحدّاد", en: "The Smith" },
      story: { ar: "صنع في قلبه الحديد الذي يجري الآن في دمك.", en: "In his core he forged the iron that now runs in your blood." },
      question: { ar: "مِمّ تُصنع مخلوقاته؟", en: "What are its creatures made of?" },
      choices: [{ ar: "من هندسة كاملة", en: "Perfect geometry" }, { ar: "من موسيقى", en: "Music" }, { ar: "من ظلّ وضوء", en: "Shadow and light" }],
    },
    {
      name: { ar: "التوأم", en: "The Twin" },
      story: { ar: "دارت حول أختها ملايين السنين، ولم تتلامسا إلا مرة واحدة.", en: "She circled her sister for millions of years. They touched only once." },
      question: { ar: "كيف يلتقي سكانه؟", en: "How do its people meet?" },
      choices: [{ ar: "في مواعيد لا تتغيّر", en: "At hours that never change" }, { ar: "بالصدفة دائماً", en: "Always by chance" }, { ar: "في أحلامهم فقط", en: "Only in their dreams" }],
    },
    {
      name: { ar: "الصامتة", en: "The Quiet One" },
      story: { ar: "انطفأت منذ زمن، لكن ضوءها ما زال في الطريق إلينا.", en: "She went out long ago, but her light is still on its way to us." },
      question: { ar: "ماذا يحدث للذكريات هناك؟", en: "What happens to memories there?" },
      choices: [{ ar: "تُحفظ في مكتبة", en: "They are kept in a library" }, { ar: "تتحوّل إلى طيور", en: "They turn into birds" }, { ar: "تذوب في الماء", en: "They dissolve in water" }],
    },
    {
      name: { ar: "الأخيرة", en: "The Last" },
      story: { ar: "ستكون آخر نجمة تبقى، وهي تعرف ذلك.", en: "She will be the last star left, and she knows it." },
      question: { ar: "كيف ينتهي عالمك؟", en: "How does your world end?" },
      choices: [{ ar: "يعود إلى بدايته", en: "It returns to its beginning" }, { ar: "لا يعرف أنه انتهى", en: "It never learns it has ended" }, { ar: "يُغلق عينيه", en: "It closes its eyes" }],
    },
  ],
};
