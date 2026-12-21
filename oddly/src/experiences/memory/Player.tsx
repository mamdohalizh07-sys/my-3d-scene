"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/LocaleContext";
import type { L } from "@/lib/i18n";
import { Frame } from "../Frame";
import type { PlayerProps } from "../types";
import { changeRounds, choiceReasons, claimedSymbol, cultureQuestions, sceneQuestions, studyWords, SYMBOLS, testWords, type Question, type Shape } from "./content";
import { Room } from "./Room";

export default function MemoryPlayer({ stage, answers, advance }: PlayerProps) {
  switch (stage) {
    case 0: return <PickSymbol onDone={(symbol) => advance({ symbol })} />;
    case 1: return <Words onDone={(words) => advance({ words })} />;
    case 2: return <Scene onDone={(scene) => advance({ scene })} />;
    case 3: return <Changes onDone={(changes) => advance({ changes })} />;
    case 4: return <Culture onDone={(culture) => advance({ culture })} />;
    default: return <WhyThis picked={Number(answers.symbol)} onDone={(choice) => advance({ choice })} />;
  }
}

const symbolNames: L[] = [
  { ar: "الرمز الأول", en: "First symbol" }, { ar: "الرمز الثاني", en: "Second symbol" },
  { ar: "الرمز الثالث", en: "Third symbol" }, { ar: "الرمز الرابع", en: "Fourth symbol" },
];

/** Related on purpose: close enough to swap, different enough to notice. */
function Symbol({ id, className }: { id: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {id === 0 && <><circle cx="50" cy="50" r="34" /><path d="M50 16v68M26 50h48" /><circle cx="50" cy="50" r="9" fill="currentColor" /></>}
      {id === 1 && <><path d="M50 14l34 60H16z" /><circle cx="50" cy="54" r="13" /><path d="M50 74v14" /></>}
      {id === 2 && <><path d="M50 14l36 36-36 36-36-36z" /><path d="M32 50q18-20 36 0q-18 20-36 0z" /></>}
      {id === 3 && <><path d="M20 30a34 34 0 1 0 60 0" /><path d="M50 12v42M36 26l14-14 14 14" /></>}
    </svg>
  );
}

function PickSymbol({ onDone }: { onDone: (i: number) => void }) {
  const { locale } = useLocale();
  return (
    <Frame title={{ ar: "اختر الرمز الأقرب إليك", en: "Pick the symbol that feels closest to you" }[locale]} lead={{ ar: "لا توجد إجابة صحيحة. ثق بشعورك الأول.", en: "There is no right answer. Trust your first feeling." }[locale]}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: SYMBOLS }, (_, i) => (
          <button key={i} className="choice aspect-square justify-center text-violet-soft" aria-label={symbolNames[i][locale]} onClick={() => onDone(i)}>
            <Symbol id={i} className="w-3/5" />
          </button>
        ))}
      </div>
    </Frame>
  );
}

const WORD_MS = 1100;

function Words({ onDone }: { onDone: (seen: boolean[]) => void }) {
  const { locale, t } = useLocale();
  // -1 waits for the player, 0..n-1 shows words, n starts the test
  const [at, setAt] = useState(-1);
  const [picks, setPicks] = useState<boolean[]>([]);
  const showing = at >= 0 && at < studyWords.length;

  useEffect(() => {
    if (!showing) return;
    const id = setTimeout(() => setAt(at + 1), WORD_MS);
    return () => clearTimeout(id);
  }, [at, showing]);

  if (at < 0) {
    return (
      <Frame title={{ ar: "احفظ الكلمات", en: "Memorise the words" }[locale]} lead={{ ar: "ستظهر 14 كلمة، واحدة كل ثانية تقريباً. لا تكتبها. فقط راقبها.", en: "14 words will appear, about one a second. Do not write them down. Just watch." }[locale]}>
        <button className="btn btn-main" onClick={() => setAt(0)}>{{ ar: "اعرض الكلمات", en: "Show the words" }[locale]}</button>
      </Frame>
    );
  }
  if (showing) {
    return (
      <div className="grid flex-1 place-content-center px-5 pb-24 text-center" aria-live="polite">
        <p key={at} className="veil font-display text-6xl font-bold sm:text-8xl" style={{ animationDuration: "160ms" }}>{studyWords[at][locale]}</p>
      </div>
    );
  }
  const answer = (seen: boolean) => {
    const next = [...picks, seen];
    if (next.length === testWords.length) onDone(next);
    else setPicks(next);
  };
  return (
    <Frame title={{ ar: "هل ظهرت هذه الكلمة؟", en: "Did this word appear?" }[locale]} lead={<span className="nums">{`${picks.length + 1} ${t("exp.of")} ${testWords.length}`}</span>}>
      <p key={picks.length} className="arrive panel py-14 text-center font-display text-5xl font-bold" aria-live="polite" data-testid="probe">{testWords[picks.length][locale]}</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button className="btn btn-line" onClick={() => answer(true)}>{{ ar: "نعم، رأيتها", en: "Yes, I saw it" }[locale]}</button>
        <button className="btn btn-line" onClick={() => answer(false)}>{{ ar: "لا، لم تظهر", en: "No, it did not" }[locale]}</button>
      </div>
    </Frame>
  );
}

type Rated = { option: number; sure: boolean };

/** One question at a time; the answer is given together with how sure the player is. */
function Questions({ list, onDone }: { list: Question[]; onDone: (answers: Rated[]) => void }) {
  const { locale } = useLocale();
  const [given, setGiven] = useState<Rated[]>([]);
  const [option, setOption] = useState<number | null>(null);
  const q = list[given.length];
  const confirm = (sure: boolean) => {
    if (option === null) return;
    const next = [...given, { option, sure }];
    if (next.length === list.length) return onDone(next);
    setGiven(next);
    setOption(null);
  };
  return (
    <div key={q.id} className="arrive">
      <Frame title={q.prompt[locale]}>
        <div className="grid gap-2.5">
          {q.options.map((o, i) => (
            <button key={i} className="choice" aria-pressed={option === i} onClick={() => setOption(i)}><bdi>{o[locale]}</bdi></button>
          ))}
        </div>
        <p className="mt-7 text-sm text-mute">{{ ar: "كم أنت واثق من إجابتك؟", en: "How sure are you?" }[locale]}</p>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <button className="btn btn-main" disabled={option === null} onClick={() => confirm(true)}>{{ ar: "متأكد", en: "Certain" }[locale]}</button>
          <button className="btn btn-line" disabled={option === null} onClick={() => confirm(false)}>{{ ar: "أخمّن", en: "Guessing" }[locale]}</button>
        </div>
      </Frame>
    </div>
  );
}

const LOOK_SECONDS = 8;

function Scene({ onDone }: { onDone: (answers: Rated[]) => void }) {
  const { locale } = useLocale();
  const [phase, setPhase] = useState<"ready" | "look" | "ask">("ready");
  useEffect(() => {
    if (phase !== "look") return;
    const id = setTimeout(() => setPhase("ask"), LOOK_SECONDS * 1000);
    return () => clearTimeout(id);
  }, [phase]);

  if (phase === "ask") return <Questions list={sceneQuestions} onDone={onDone} />;
  if (phase === "look") {
    return (
      <div className="mx-auto w-full max-w-4xl flex-1 px-5 pb-10 pt-6">
        <div className="mb-4 h-1 overflow-hidden rounded-full bg-line">
          <div className="h-full origin-[left] bg-blue rtl:origin-[right]" style={{ animation: `drain ${LOOK_SECONDS}s linear forwards` }} />
        </div>
        <Room className="veil w-full rounded-panel border border-line" />
        <style>{"@keyframes drain { to { transform: scaleX(0) } }"}</style>
      </div>
    );
  }
  return (
    <Frame title={{ ar: "ادخل الغرفة", en: "Enter the room" }[locale]} lead={{ ar: "أمامك 8 ثوانٍ لتنظر حولك، ثم تُغلق الغرفة ونسألك عنها.", en: "You have 8 seconds to look around. Then the room closes and we ask you about it." }[locale]}>
      <button className="btn btn-main" onClick={() => setPhase("look")}>{{ ar: "افتح الباب", en: "Open the door" }[locale]}</button>
    </Frame>
  );
}

const hue = { violet: "#a06bff", blue: "#3bbdf5", white: "#efedf8" };

function ShapeView({ s }: { s: Shape }) {
  return (
    <svg viewBox="0 0 40 40" className="w-3/5" fill={hue[s.hue]} aria-hidden>
      <g transform={`rotate(${s.turn} 20 20)`}>
        {s.kind === "circle" && <circle cx="20" cy="20" r="13" />}
        {s.kind === "square" && <rect x="8" y="8" width="24" height="24" />}
        {s.kind === "triangle" && <path d="M20 6l15 26H5z" />}
        {s.kind === "bar" && <rect x="3" y="15" width="34" height="10" />}
      </g>
    </svg>
  );
}

const SHOW_MS = 800;
const BLANK_MS = 250;

function Changes({ onDone }: { onDone: (cells: number[]) => void }) {
  const { locale, t } = useLocale();
  const [found, setFound] = useState<number[]>([]);
  // 0 before, 1 blank, 2 after, 3 blank. About one blank a second: well under flicker limits.
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setBeat((beat + 1) % 4), beat % 2 ? BLANK_MS : SHOW_MS);
    return () => clearTimeout(id);
  }, [beat]);
  const round = changeRounds[found.length];
  const cells = beat < 2 ? round.before : round.after;
  const pick = (i: number) => {
    const next = [...found, i];
    if (next.length === changeRounds.length) return onDone(next);
    setFound(next);
    setBeat(0);
  };
  return (
    <Frame
      title={{ ar: "شكل واحد يتغيّر. أيها؟", en: "One shape keeps changing. Which one?" }[locale]}
      lead={<>{{ ar: "الصورتان تتناوبان. المس الشكل الذي يتغيّر، ولك محاولة واحدة في كل جولة.", en: "The two pictures alternate. Tap the shape that changes. You get one try per round." }[locale]} <span className="nums">{`${found.length + 1} ${t("exp.of")} ${changeRounds.length}`}</span></>}
    >
      <div className="grid grid-cols-4 gap-2 sm:gap-3" dir="ltr">
        {cells.map((s, i) => (
          <button key={i} className="choice aspect-square min-h-0 justify-center p-0" aria-label={`${i + 1}`} onClick={() => pick(i)}>
            <span className="grid w-full place-items-center" style={{ visibility: beat % 2 ? "hidden" : "visible" }}><ShapeView s={s} /></span>
          </button>
        ))}
      </div>
    </Frame>
  );
}

function Culture({ onDone }: { onDone: (answers: Rated[]) => void }) {
  const { locale } = useLocale();
  const [ready, setReady] = useState(false);
  if (ready) return <Questions list={cultureQuestions} onDone={onDone} />;
  return (
    <Frame title={{ ar: "أشياء رأيتها مئات المرات", en: "Things you have seen a hundred times" }[locale]} lead={{ ar: "ثلاثة أسئلة عن صور مشهورة. أجب من ذاكرتك لا من الإنترنت.", en: "Three questions about famous images. Answer from memory, not from the internet." }[locale]}>
      <button className="btn btn-main" onClick={() => setReady(true)}>{{ ar: "اسألني", en: "Ask me" }[locale]}</button>
    </Frame>
  );
}

function WhyThis({ picked, onDone }: { picked: number; onDone: (reason: number) => void }) {
  const { locale } = useLocale();
  return (
    <Frame title={{ ar: "لماذا اخترت هذا الرمز؟", en: "Why did you pick this symbol?" }[locale]} lead={{ ar: "في البداية طلبنا منك اختيار رمز. ما الذي شدّك إليه؟", en: "At the start we asked you to pick a symbol. What drew you to it?" }[locale]}>
      <div className="panel grid place-items-center py-8 text-violet-soft"><Symbol id={claimedSymbol(picked)} className="w-32" /></div>
      <div className="mt-4 grid gap-2.5">
        {choiceReasons.map((r, i) => <button key={i} className="choice" onClick={() => onDone(i)}>{r[locale]}</button>)}
      </div>
    </Frame>
  );
}
