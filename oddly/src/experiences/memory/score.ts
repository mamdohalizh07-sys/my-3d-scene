import { z } from "zod";
import type { L } from "@/lib/i18n";
import type { Result } from "../types";

const confident = z.object({ option: z.number().int().min(0).max(4), sure: z.boolean() });
export const memoryAnswers = z.object({
  symbol: z.number().int().min(0).max(3),
  words: z.array(z.boolean()).length(10),
  scene: z.array(confident).length(4),
  changes: z.array(z.number().int().min(0).max(11)).length(3),
  culture: z.array(confident).length(3),
  choice: z.number().int().min(0).max(3),
});

const SEEN = [true, false, false, true, false, true, false, true, false, true];
const LURES = [1, 6];
const SCENE = [1, 3, 1, 1];
const CULTURE = [2, 1, 1];
const CHANGED = [6, 11, 5];
const NOT_MINE = 2;

const profiles: Record<"archive" | "storyteller" | "witness" | "editor", { headline: L; summary: L }> = {
  archive: {
    headline: { ar: "الأرشيف", en: "The Archive" },
    summary: {
      ar: "ذاكرتك تسجّل أكثر مما تؤلّف. قاومت معظم الفخاخ، وهذا أندر مما تظن. لكن الأرشيف أيضاً تُعاد كتابة صفحاته في كل مرة تفتحه.",
      en: "Your memory records more than it invents. You resisted most of the traps, which is rarer than you think. Still, even an archive is rewritten each time it is opened.",
    },
  },
  storyteller: {
    headline: { ar: "الراوي", en: "The Storyteller" },
    summary: {
      ar: "حين تجد ذاكرتك فراغاً تملؤه بقصة مقنعة، ثم تصدّقها. ليس هذا عطلاً: العقل نفسه يستخدم هذه القدرة لتخيّل المستقبل.",
      en: "When your memory finds a gap, it fills it with a convincing story, then believes it. That is not a fault: the same ability is what lets you imagine the future.",
    },
  },
  witness: {
    headline: { ar: "الشاهد الواثق", en: "The Certain Witness" },
    summary: {
      ar: "كنت متأكداً في مواضع كنت فيها مخطئاً. الثقة والدقة طريقان مختلفان في الدماغ، ولهذا يخطئ شهود العيان الصادقون.",
      en: "You were sure in places where you were wrong. Confidence and accuracy take separate paths in the brain, which is why honest eyewitnesses still get it wrong.",
    },
  },
  editor: {
    headline: { ar: "المحرّر", en: "The Editor" },
    summary: {
      ar: "تحتفظ بجوهر ما حدث وتعيد صياغة التفاصيل. هكذا تعمل معظم الذاكرات: تحفظ المعنى وتتبرع بالباقي.",
      en: "You keep the essence of what happened and rephrase the details. Most memories work this way: they save the meaning and give the rest away.",
    },
  },
};

export function scoreMemory(input: unknown): Result {
  const a = memoryAnswers.parse(input);
  const wordsRight = a.words.filter((v, i) => v === SEEN[i]).length;
  const sceneRight = a.scene.map((q, i) => q.option === SCENE[i]);
  const cultureRight = a.culture.map((q, i) => q.option === CULTURE[i]);
  const changesRight = a.changes.filter((v, i) => v === CHANGED[i]).length;
  const noticed = a.choice === NOT_MINE;

  const score =
    wordsRight * 3 +
    sceneRight.filter(Boolean).length * 6 +
    changesRight * 5 +
    cultureRight.filter(Boolean).length * 5 +
    (noticed ? 16 : 0);

  const lured = LURES.filter((i) => a.words[i]).length;
  const bookInvented = !sceneRight[1];
  const falseCount = lured + (bookInvented ? 1 : 0) + cultureRight.filter((ok) => !ok).length + (noticed ? 0 : 1);
  const falseIndex = Math.round((falseCount / 7) * 100);

  const rated = [...a.scene.map((q, i) => ({ sure: q.sure, ok: sceneRight[i] })), ...a.culture.map((q, i) => ({ sure: q.sure, ok: cultureRight[i] }))];
  const sure = rated.filter((r) => r.sure);
  const overconfidence = sure.length ? Math.round((sure.filter((r) => !r.ok).length / sure.length) * 100) : 0;

  const profile = score >= 85 ? "archive" : falseIndex >= 57 ? "storyteller" : sure.length >= 2 && overconfidence >= 50 ? "witness" : "editor";

  return {
    score,
    ...profiles[profile],
    meters: [
      { label: { ar: "دقة الذاكرة", en: "Memory accuracy" }, value: score },
      { label: { ar: "ذكريات مزيّفة", en: "False memories" }, value: falseIndex },
      { label: { ar: "ثقة في غير محلها", en: "Misplaced confidence" }, value: overconfidence },
    ],
    facts: [
      {
        ok: lured === 0,
        title: lured
          ? { ar: "تذكّرت كلمة لم تظهر أبداً", en: "You remembered a word that never appeared" }
          : { ar: "قاومت الكلمات الشبح", en: "You resisted the ghost words" },
        note: {
          ar: "كلمتا «نوم» و«حلوى» لم تُعرضا. كل الكلمات حولهما تشير إليهما، فيستنتجهما الدماغ ثم يسجّل الاستنتاج كأنه ذكرى.",
          en: "“Sleep” and “candy” were never shown. Every word around them points to them, so the brain infers them and files the inference as a memory.",
        },
      },
      {
        ok: !bookInvented,
        title: bookInvented
          ? { ar: "وصفت كتاباً غير موجود", en: "You described a book that was not there" }
          : { ar: "لم يخدعك السؤال", en: "The question did not fool you" },
        note: {
          ar: "لم يكن في الغرفة أي كتاب. السؤال افترض وجوده، والافتراض وحده يكفي أحياناً لزرع ذكرى.",
          en: "There was no book in the room. The question assumed one, and an assumption is sometimes enough to plant a memory.",
        },
      },
      {
        ok: sceneRight[2],
        title: { ar: "الساعة كانت 8:20", en: "The clock showed 8:20" },
        note: {
          ar: "صور إعلانات الساعات تعرض غالباً 10:10، وقد يستعير الدماغ المألوف حين تغيب عنه التفاصيل.",
          en: "Watch adverts usually show 10:10, and the brain may borrow the familiar when it lacks the detail.",
        },
      },
      {
        ok: changesRight === 3,
        title: { ar: `رصدت ${changesRight} من 3 تغيّرات`, en: `You caught ${changesRight} of 3 changes` },
        note: {
          ar: "ومضة قصيرة بين صورتين تكفي لإخفاء تغيّر واضح. يُسمى ذلك «عمى التغيّر».",
          en: "A brief blank between two images is enough to hide an obvious change. This is called change blindness.",
        },
      },
      {
        ok: cultureRight.every(Boolean),
        title: { ar: "ذكريات يتشاركها الملايين", en: "Memories millions share" },
        note: {
          ar: "رجل المونوبولي بلا عدسة، وطرف ذيل بيكاتشو أصفر، والملكة تقول «Magic mirror». يُعرف هذا الخطأ الجماعي بـ«تأثير مانديلا».",
          en: "The Monopoly man has no monocle, Pikachu's tail tip is yellow, and the queen says “Magic mirror”. This shared mistake is known as the Mandela effect.",
        },
      },
      {
        ok: noticed,
        title: noticed
          ? { ar: "كشفت الرمز المبدَّل", en: "You caught the swapped symbol" }
          : { ar: "دافعت عن اختيار لم تتخذه", en: "You defended a choice you never made" },
        note: {
          ar: "الرمز الذي عرضناه في النهاية ليس الذي اخترته في البداية. كثيرون يبرّرون الاختيار المزيّف بثقة، وتُسمى الظاهرة «عمى الاختيار».",
          en: "The symbol we showed at the end was not the one you picked at the start. Many people confidently justify the fake choice. It is called choice blindness.",
        },
      },
    ],
    flags: [...(noticed ? ["caught-swap"] : []), ...(falseIndex >= 57 ? ["false-memories"] : [])],
  };
}
