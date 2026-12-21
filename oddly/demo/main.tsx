import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@/app/globals.css";
import HeroScene from "@/components/three/HeroScene";
import { LocaleProvider } from "@/components/LocaleContext";
import { Meter } from "@/components/ui";
import MemoryPlayer from "@/experiences/memory/Player";
import { scoreMemory } from "@/experiences/memory/score";
import type { Answers, Result, SavedState } from "@/experiences/types";
import { dir, type Locale } from "@/lib/i18n";
import { readState, writeState } from "@/lib/local";
import { ui } from "@/lib/ui";

/** The memory experience on its own, as one page: no server, accounts or points. */
const SLUG = "demo-memory";
const TOTAL = 6;
const START: SavedState = { stage: 0, answers: {} };

function Demo() {
  const [locale, setLocale] = useState<Locale>("ar");
  const [state, setState] = useState<SavedState | null>(() => readState(SLUG));
  const [result, setResult] = useState<Result | null>(null);
  const [copy, setCopy] = useState<"idle" | "done" | "failed">("idle");
  const area = useRef<HTMLDivElement>(null);
  const t = ui(locale);
  const say = (ar: string, en: string) => (locale === "ar" ? ar : en);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir(locale);
  }, [locale]);
  const stage = state?.stage;
  useEffect(() => {
    scrollTo(0, 0);
    area.current?.focus({ preventScroll: true });
  }, [stage, result]);

  const go = (next: SavedState | null) => {
    setState(next);
    writeState(SLUG, next);
  };
  const advance = (patch: Answers) => {
    const answers = { ...state!.answers, ...patch };
    if (state!.stage + 1 < TOTAL) return go({ stage: state!.stage + 1, answers });
    setResult(scoreMemory(answers));
    go(null);
  };
  const restart = () => {
    setResult(null);
    setCopy("idle");
    go(START);
  };
  const copyResult = () =>
    navigator.clipboard
      .writeText(`${say("هل ذاكرتك تخدعك؟", "Is your memory lying to you?")} ${result!.headline[locale]} (${result!.score}/100)`)
      .then(() => setCopy("done"), () => setCopy("failed"));

  const other = locale === "ar" ? "en" : "ar";
  return (
    <LocaleProvider locale={locale}>
      <div className="flex min-h-dvh flex-col">
        <header className="wrap relative z-10 flex h-18 shrink-0 items-center justify-between">
          <span className="font-display text-xl font-extrabold tracking-[0.14em]" dir="ltr">ODDLY</span>
          <button className="btn btn-line btn-small" lang={other} onClick={() => setLocale(other)}>{other === "ar" ? "العربية" : "English"}</button>
        </header>
        <div ref={area} tabIndex={-1} className="flex flex-1 flex-col outline-none">
          {result ? (
            <div className="wrap arrive pb-20 pt-8">
              <p className="nums font-display text-7xl font-bold text-violet-soft" data-testid="score">{result.score}<span className="text-2xl text-mute"> / 100</span></p>
              <h1 className="mt-4 text-4xl sm:text-5xl">{result.headline[locale]}</h1>
              <p className="mt-4 max-w-2xl text-lg text-mute">{result.summary[locale]}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button className="btn btn-main" onClick={restart}>{t("result.again")}</button>
                <button className="btn btn-line" aria-live="polite" onClick={copyResult}>{copy === "done" ? say("نُسخت النتيجة", "Result copied") : copy === "failed" ? t("result.copyFailed") : say("انسخ النتيجة", "Copy result")}</button>
              </div>
              <div className="mt-12 grid gap-x-10 gap-y-6 sm:grid-cols-3">
                {result.meters.map((m) => <Meter key={m.label.en} label={m.label[locale]} value={m.value} locale={locale} />)}
              </div>
              <h2 className="mt-14 text-2xl">{t("result.where")}</h2>
              <ul className="mt-5 divide-y divide-line border-y border-line">
                {result.facts.map((f) => (
                  <li key={f.title.en} className="grid gap-x-10 gap-y-1 py-5 md:grid-cols-[1fr_1.4fr]">
                    <h3 className={`text-lg ${f.ok ? "text-good" : "text-bad"}`}>{f.ok ? "✓" : "✕"} {f.title[locale]}</h3>
                    <p className="text-mute">{f.note[locale]}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-8 text-sm text-mute">{t("exp.disclaimer")}</p>
            </div>
          ) : state ? (
            <>
              <div className="wrap">
                <div className="flex gap-1.5" aria-hidden>
                  {Array.from({ length: TOTAL }, (_, i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < state.stage ? "bg-violet" : i === state.stage ? "bg-violet-soft" : "bg-line"}`} />)}
                </div>
                <p className="nums mt-3 text-sm text-mute">{t("exp.stage")} {state.stage + 1} {t("exp.of")} {TOTAL}</p>
              </div>
              <div key={state.stage} className="arrive flex flex-1 flex-col">
                <MemoryPlayer content={null} stage={state.stage} answers={state.answers} advance={advance} />
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-end">
              <div className="absolute inset-0 overflow-hidden"><HeroScene key={locale} /></div>
              <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-void via-void/70 to-transparent md:h-1/3" />
              <div className="wrap arrive relative pb-14">
                <h1 className="max-w-[12ch] text-5xl font-extrabold sm:text-7xl">{say("هل ذاكرتك تخدعك؟", "Is your memory lying to you?")}</h1>
                <p className="mt-5 max-w-xl text-lg">{say("ست مراحل في ست دقائق. في مكان ما بينها سنزرع ذكرى لم تحدث.", "Six stages in six minutes. Somewhere along the way we will plant a memory that never happened.")}</p>
                <button className="btn btn-main mt-7" onClick={() => go(START)}>{t("exp.start")}</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </LocaleProvider>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Demo /></StrictMode>);
