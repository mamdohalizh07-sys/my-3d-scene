import type { L } from "@/lib/i18n";

/** Safe to ship to the browser: nothing here says which answer is right. */
export const studyWords: L[] = [
  { ar: "سرير", en: "bed" },
  { ar: "وسادة", en: "pillow" },
  { ar: "حلم", en: "dream" },
  { ar: "ليل", en: "night" },
  { ar: "نعاس", en: "drowsy" },
  { ar: "شخير", en: "snore" },
  { ar: "بطانية", en: "blanket" },
  { ar: "سكر", en: "sugar" },
  { ar: "عسل", en: "honey" },
  { ar: "كعكة", en: "cake" },
  { ar: "شوكولاتة", en: "chocolate" },
  { ar: "مربى", en: "jam" },
  { ar: "دبس", en: "syrup" },
  { ar: "بسكويت", en: "biscuit" },
];

export const testWords: L[] = [
  { ar: "شخير", en: "snore" },
  { ar: "نوم", en: "sleep" },
  { ar: "جسر", en: "bridge" },
  { ar: "عسل", en: "honey" },
  { ar: "مفتاح", en: "key" },
  { ar: "وسادة", en: "pillow" },
  { ar: "حلوى", en: "candy" },
  { ar: "كعكة", en: "cake" },
  { ar: "غيمة", en: "cloud" },
  { ar: "حلم", en: "dream" },
];

export type Question = { id: string; prompt: L; options: L[] };

export const sceneQuestions: Question[] = [
  {
    id: "candles",
    prompt: { ar: "كم شمعة كانت على الطاولة؟", en: "How many candles were on the table?" },
    options: [{ ar: "اثنتان", en: "Two" }, { ar: "ثلاث", en: "Three" }, { ar: "أربع", en: "Four" }],
  },
  {
    id: "book",
    prompt: { ar: "ما لون الكتاب الذي كان بجانب المزهرية؟", en: "What colour was the book beside the vase?" },
    options: [{ ar: "أحمر", en: "Red" }, { ar: "أخضر", en: "Green" }, { ar: "أسود", en: "Black" }, { ar: "لم يكن هناك كتاب", en: "There was no book" }],
  },
  {
    id: "clock",
    prompt: { ar: "إلى أي ساعة كانت تشير ساعة الحائط؟", en: "What time did the wall clock show?" },
    options: [{ ar: "10:10", en: "10:10" }, { ar: "8:20", en: "8:20" }, { ar: "3:45", en: "3:45" }],
  },
  {
    id: "moon",
    prompt: { ar: "كيف كان القمر في النافذة؟", en: "How did the moon look in the window?" },
    options: [{ ar: "بدراً كاملاً", en: "Full" }, { ar: "هلالاً", en: "A crescent" }, { ar: "لم يكن هناك قمر", en: "There was no moon" }],
  },
];

export const cultureQuestions: Question[] = [
  {
    id: "monopoly",
    prompt: { ar: "رجل لعبة المونوبولي ذو القبعة والشارب: ماذا يضع على عينه؟", en: "The Monopoly man, with his top hat and moustache: what is on his eye?" },
    options: [{ ar: "عدسة أحادية (مونوكل)", en: "A monocle" }, { ar: "نظارة", en: "Glasses" }, { ar: "لا شيء", en: "Nothing" }],
  },
  {
    id: "pikachu",
    prompt: { ar: "ما لون طرف ذيل بيكاتشو؟", en: "What colour is the tip of Pikachu's tail?" },
    options: [{ ar: "أسود", en: "Black" }, { ar: "أصفر", en: "Yellow" }, { ar: "بني", en: "Brown" }],
  },
  {
    id: "mirror",
    prompt: { ar: "في فيلم ديزني «بياض الثلج» (1937) بالإنجليزية، كيف تنادي الملكة مرآتها؟", en: "In Disney's Snow White (1937), how does the queen address her mirror?" },
    options: [
      { ar: "Mirror, mirror on the wall", en: "Mirror, mirror on the wall" },
      { ar: "Magic mirror on the wall", en: "Magic mirror on the wall" },
    ],
  },
];

/** Reasons offered when the wrong symbol is presented as the player's own pick. */
export const choiceReasons: L[] = [
  { ar: "شكله أكثر توازناً", en: "Its shape felt more balanced" },
  { ar: "شعرت أنه الأغرب بينها", en: "It felt like the strangest one" },
  { ar: "هذا ليس الرمز الذي اخترته", en: "This is not the symbol I picked" },
  { ar: "جذبني دون سبب واضح", en: "It drew me in for no clear reason" },
];

export type Shape = { kind: "circle" | "square" | "triangle" | "bar"; hue: "violet" | "blue" | "white"; turn: number };
const base: Shape[] = [
  { kind: "circle", hue: "violet", turn: 0 }, { kind: "bar", hue: "blue", turn: 45 }, { kind: "square", hue: "white", turn: 0 }, { kind: "triangle", hue: "violet", turn: 0 },
  { kind: "bar", hue: "white", turn: 0 }, { kind: "triangle", hue: "blue", turn: 180 }, { kind: "circle", hue: "blue", turn: 0 }, { kind: "square", hue: "violet", turn: 45 },
  { kind: "square", hue: "blue", turn: 0 }, { kind: "circle", hue: "white", turn: 0 }, { kind: "triangle", hue: "white", turn: 90 }, { kind: "bar", hue: "violet", turn: 135 },
];
const change = (i: number, patch: Partial<Shape>) => base.map((s, j) => (j === i ? { ...s, ...patch } : s));

/** Each round alternates two grids that differ in one cell. */
export const changeRounds: { before: Shape[]; after: Shape[] }[] = [
  { before: base, after: change(6, { hue: "white" }) },
  { before: base, after: change(11, { turn: 45 }) },
  { before: base, after: change(5, { turn: 0 }) },
];

export const SYMBOLS = 4;
/** The symbol the player is told they picked. */
export const claimedSymbol = (picked: number) => (picked + 1) % SYMBOLS;
