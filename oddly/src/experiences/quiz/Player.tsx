"use client";

import { useState } from "react";
import { useLocale } from "@/components/LocaleContext";
import { Frame } from "../Frame";
import type { PlayerProps } from "../types";
import type { QuizContent } from "./config";

export default function QuizPlayer({ content, stage, answers, advance }: PlayerProps<QuizContent>) {
  const { locale, t } = useLocale();
  const [pick, setPick] = useState<number | null>(null);
  const q = content.questions[stage];
  const picks = (answers.picks as number[] | undefined) ?? [];
  return (
    <Frame title={q.prompt[locale]}>
      <div className="grid gap-2.5">
        {q.options.map((o, i) => (
          <button key={i} className="choice" aria-pressed={pick === i} onClick={() => setPick(i)}><bdi>{o[locale]}</bdi></button>
        ))}
      </div>
      <button className="btn btn-main mt-6" disabled={pick === null} onClick={() => advance({ picks: [...picks, pick] })}>
        {stage + 1 < content.questions.length ? { ar: "السؤال التالي", en: "Next question" }[locale] : t("play.showResult")}
      </button>
    </Frame>
  );
}
