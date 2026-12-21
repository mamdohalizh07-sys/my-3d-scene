import type { L } from "@/lib/i18n";
import type { CategoryId } from "@/lib/categories";
import type { EngineId } from "@/experiences/types";
import type { QuizConfig } from "@/experiences/quiz/config";

const intuition: QuizConfig = {
  questions: [
    {
      prompt: { ar: "مضرب وكرة ثمنهما معاً 110 ريالات. المضرب أغلى من الكرة بـ100 ريال. كم ثمن الكرة؟", en: "A bat and a ball cost 110 together. The bat costs 100 more than the ball. What does the ball cost?" },
      options: [{ ar: "10", en: "10" }, { ar: "5", en: "5" }, { ar: "15", en: "15" }],
      correct: 1,
      note: { ar: "لو كانت الكرة بـ10 لكان المضرب بـ110 والمجموع 120. الصحيح: 5 و105.", en: "If the ball were 10, the bat would be 110 and the total 120. It is 5 and 105." },
    },
    {
      prompt: { ar: "5 آلات تصنع 5 قطع في 5 دقائق. كم تحتاج 100 آلة لصنع 100 قطعة؟", en: "5 machines make 5 parts in 5 minutes. How long do 100 machines need for 100 parts?" },
      options: [{ ar: "100 دقيقة", en: "100 minutes" }, { ar: "20 دقيقة", en: "20 minutes" }, { ar: "5 دقائق", en: "5 minutes" }],
      correct: 2,
      note: { ar: "كل آلة تصنع قطعة في 5 دقائق، مهما كان العدد.", en: "Each machine makes one part in 5 minutes, however many there are." },
    },
    {
      prompt: { ar: "زنابق في بحيرة تتضاعف مساحتها كل يوم وتغطي البحيرة في 48 يوماً. متى غطّت نصفها؟", en: "Lily pads double in area every day and cover the lake in 48 days. When did they cover half of it?" },
      options: [{ ar: "اليوم 24", en: "Day 24" }, { ar: "اليوم 47", en: "Day 47" }, { ar: "اليوم 36", en: "Day 36" }],
      correct: 1,
      note: { ar: "قبل الامتلاء بيوم واحد كانت نصف ممتلئة.", en: "One day before it was full, it was half full." },
    },
    {
      prompt: { ar: "في سباق، تجاوزت صاحب المركز الثاني. ما مركزك الآن؟", en: "In a race, you overtake the runner in second place. What place are you in?" },
      options: [{ ar: "الأول", en: "First" }, { ar: "الثاني", en: "Second" }, { ar: "الثالث", en: "Third" }],
      correct: 1,
      note: { ar: "أخذت مكانه، والأول ما زال أمامك.", en: "You took their place; first is still ahead of you." },
    },
    {
      prompt: { ar: "كم شخصاً يكفي في غرفة ليصبح احتمال تطابق يومَي ميلاد اثنين منهم أكثر من 50%؟", en: "How many people in a room make it over 50% likely that two share a birthday?" },
      options: [{ ar: "183", en: "183" }, { ar: "57", en: "57" }, { ar: "23", en: "23" }],
      correct: 2,
      note: { ar: "23 شخصاً يكوّنون 253 زوجاً مختلفاً، وهذا ما ينساه الحدس.", en: "23 people form 253 different pairs, which is the part intuition forgets." },
    },
  ],
  results: [
    { from: 0, headline: { ar: "الحدس يقود", en: "Intuition is driving" }, summary: { ar: "أول إجابة تخطر لك تفوز غالباً. سريعة ومريحة، وهذه الأسئلة صُممت لاصطيادها.", en: "The first answer that comes to you usually wins. It is quick and comfortable, and these questions were built to catch it." } },
    { from: 60, headline: { ar: "شكّ في محلّه", en: "Healthy doubt" }, summary: { ar: "تتوقف أحياناً لتراجع إجابتك الأولى. مرات قليلة إضافية وستنجو من الفخ كله.", en: "You sometimes stop to check your first answer. A few more times and you would escape the trap entirely." } },
    { from: 100, headline: { ar: "منيع على البديهة", en: "Intuition-proof" }, summary: { ar: "لم يمر عليك أي فخ. إما أنك تشك في كل شيء، أو أنك رأيت هذه الأسئلة من قبل.", en: "Not one trap worked. Either you doubt everything, or you have seen these before." } },
  ],
};

type SeedExperience = {
  slug: string; category: CategoryId; engine: EngineId; access: "free" | "premium";
  title: L; tagline: L; description: L; minutes: number; maxPoints: number; config?: unknown;
};

export const seedExperiences: SeedExperience[] = [
  {
    slug: "is-your-memory-lying", category: "mind", engine: "memory", access: "free", minutes: 6, maxPoints: 300,
    title: { ar: "هل ذاكرتك تخدعك؟", en: "Is your memory lying to you?" },
    tagline: { ar: "ست مراحل لاصطياد ذكريات لم تحدث.", en: "Six stages that hunt for memories that never happened." },
    description: {
      ar: "ستحفظ كلمات، وتدخل غرفة لثوانٍ، وتبحث عمّا تغيّر، وتجيب عن أشياء تظن أنك تعرفها جيداً. في مكان ما بينها سنزرع ذكرى مزيّفة. في النهاية ترى أي نوع من الذاكرات تملك، وأين خدعتك بالضبط.",
      en: "You will memorise words, visit a room for a few seconds, look for what changed, and answer things you think you know well. Somewhere along the way we will plant a false memory. At the end you see what kind of memory you have, and exactly where it fooled you.",
    },
  },
  {
    slug: "ten-seconds", category: "challenge", engine: "time", access: "free", minutes: 2, maxPoints: 200,
    title: { ar: "عشر ثوانٍ", en: "Ten Seconds" },
    tagline: { ar: "أوقف الساعة في اللحظة الصحيحة. بعد أن تختفي.", en: "Stop the clock at the right moment. After it disappears." },
    description: {
      ar: "تبدأ الساعة ثم تغيب عن الشاشة، ويبقى عدّك وحده. ثلاث جولات: 5 ثوانٍ، ثم 10 مع نبض يكذب عليك، ثم 15.",
      en: "The clock starts, then fades from the screen, and only your own count remains. Three rounds: 5 seconds, then 10 with a pulse that lies to you, then 15.",
    },
  },
  {
    slug: "do-not-trust-your-eyes", category: "impossible", engine: "illusion", access: "free", minutes: 4, maxPoints: 200,
    title: { ar: "لا تصدّق عينيك", en: "Do Not Trust Your Eyes" },
    tagline: { ar: "نقيس مقدار كذب عينيك، بالأرقام.", en: "We measure how much your eyes lie, in numbers." },
    description: {
      ar: "ثلاثة خدع بصرية تضبطها بيدك حتى «تتساوى»، ثم نكشف لك الفارق. وأخيراً شكل مستحيل ثلاثي الأبعاد، عليك إيجاد الزاوية الوحيدة التي يصبح منها ممكناً.",
      en: "Three illusions you adjust by hand until they look “equal”, then we reveal the gap. Last comes an impossible object in 3D: find the only angle from which it becomes possible.",
    },
  },
  {
    slug: "the-intuition-trap", category: "challenge", engine: "quiz", access: "free", minutes: 3, maxPoints: 150, config: intuition,
    title: { ar: "فخ البديهة", en: "The Intuition Trap" },
    tagline: { ar: "خمسة أسئلة. الإجابة الأولى خاطئة غالباً.", en: "Five questions. Your first answer is probably wrong." },
    description: {
      ar: "أسئلة قصيرة تبدو سهلة، ولكل منها جواب يقفز إلى ذهنك فوراً. المشكلة أنه ليس الجواب الصحيح.",
      en: "Short questions that look easy, each with an answer that jumps to mind at once. The trouble is that it is not the right one.",
    },
  },
  {
    slug: "room-313", category: "mystery", engine: "detective", access: "premium", minutes: 10, maxPoints: 300,
    title: { ar: "الغرفة 313", en: "Room 313" },
    tagline: { ar: "أربعة مشتبه بهم، وربع ساعة من الظلام.", en: "Four suspects and a quarter hour of darkness." },
    description: {
      ar: "سُرقت ساعة أثرية من غرفة مقفلة أثناء انقطاع الكهرباء. استجوب المشتبه بهم، وافتح أربعة ملفات فقط من ستة، ثم وجّه اتهامك مع الدليل الذي يثبته.",
      en: "An antique watch is stolen from a locked room during a power cut. Hear the suspects, open only four of six files, then make your accusation with the evidence that proves it.",
    },
  },
  {
    slug: "library-of-dead-stars", category: "universe", engine: "world", access: "premium", minutes: 7, maxPoints: 300,
    title: { ar: "مكتبة النجوم المنطفئة", en: "The Library of Dead Stars" },
    tagline: { ar: "خمس نجوم، خمسة أسئلة، وعالم يولد من إجاباتك.", en: "Five stars, five questions, and a world born from your answers." },
    description: {
      ar: "تجوّل في فضاء ثلاثي الأبعاد حيث تُحفظ النجوم بعد أن تنطفئ. اقترب من كل واحدة، واسمع قصتها، وأجب عن سؤالها الأخير. لا إجابات خاطئة هنا، بل عوالم مختلفة.",
      en: "Wander a 3D space where stars are kept after they burn out. Approach each one, hear her story and answer her last question. There are no wrong answers here, only different worlds.",
    },
  },
];

type SeedProduct = {
  slug: string; kind: "experience" | "membership"; experience?: string; durationDays?: number;
  title: L; description: L; priceMinor: number; pointsPrice?: number;
};

export const seedProducts: SeedProduct[] = [
  {
    slug: "room-313", kind: "experience", experience: "room-313", priceMinor: 1500, pointsPrice: 400,
    title: { ar: "الغرفة 313", en: "Room 313" },
    description: { ar: "قضية كاملة تُفتح لحسابك دائماً.", en: "A complete case, unlocked for your account for good." },
  },
  {
    slug: "library-of-dead-stars", kind: "experience", experience: "library-of-dead-stars", priceMinor: 1900, pointsPrice: 500,
    title: { ar: "مكتبة النجوم المنطفئة", en: "The Library of Dead Stars" },
    description: { ar: "عالم ثلاثي الأبعاد يُفتح لحسابك دائماً.", en: "A 3D world, unlocked for your account for good." },
  },
  {
    slug: "plus-month", kind: "membership", durationDays: 30, priceMinor: 2900, pointsPrice: 900,
    title: { ar: "عضوية ODDLY+ لشهر", en: "ODDLY+ for a month" },
    description: { ar: "كل التجارب المدفوعة، الحالية والجديدة، لمدة 30 يوماً.", en: "Every premium experience, current and new, for 30 days." },
  },
  {
    slug: "plus-year", kind: "membership", durationDays: 365, priceMinor: 24900,
    title: { ar: "عضوية ODDLY+ لسنة", en: "ODDLY+ for a year" },
    description: { ar: "كل التجارب المدفوعة، الحالية والجديدة، لمدة 365 يوماً.", en: "Every premium experience, current and new, for 365 days." },
  },
];
