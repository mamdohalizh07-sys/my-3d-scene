"use client";

import { useState } from "react";
import { useLocale } from "@/components/LocaleContext";
import { Frame } from "../Frame";
import type { PlayerProps } from "../types";
import type { CaseContent } from "./content";

export default function DetectivePlayer({ content: c, stage, answers, advance }: PlayerProps<CaseContent>) {
  const { locale } = useLocale();
  if (stage === 0) {
    return (
      <Frame title={{ ar: "ليلة الظلام", en: "The night of the dark" }[locale]}>
        <div className="grid gap-5 text-lg">{c.opening.map((p) => <p key={p.en}>{p[locale]}</p>)}</div>
        <button className="btn btn-main mt-8" onClick={() => advance({})}>{{ ar: "استجوب المشتبه بهم", en: "Question the suspects" }[locale]}</button>
      </Frame>
    );
  }
  if (stage === 1) {
    return (
      <Frame wide title={{ ar: "أربع روايات", en: "Four accounts" }[locale]} lead={{ ar: "اقرأها جيداً. ستبقى متاحة لك أثناء التحقيق.", en: "Read them closely. They stay available while you investigate." }[locale]}>
        <Statements c={c} />
        <button className="btn btn-main mt-8" onClick={() => advance({})}>{{ ar: "افتح ملفات الأدلة", en: "Open the evidence" }[locale]}</button>
      </Frame>
    );
  }
  if (stage === 2) return <Files c={c} onDone={(opened) => advance({ opened })} />;
  return <Accuse c={c} opened={(answers.opened as number[]) ?? []} onDone={advance} />;
}

function Statements({ c }: { c: CaseContent }) {
  const { locale } = useLocale();
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {c.suspects.map((s) => (
        <li key={s.name.en} className="panel p-5">
          <p className="font-display text-lg font-semibold">{s.name[locale]}</p>
          <p className="text-sm text-violet-soft">{s.role[locale]}</p>
          <p className="mt-3">{locale === "ar" ? `«${s.statement.ar}»` : `“${s.statement.en}”`}</p>
        </li>
      ))}
    </ul>
  );
}

function Files({ c, onDone }: { c: CaseContent; onDone: (opened: number[]) => void }) {
  const { locale } = useLocale();
  const [opened, setOpened] = useState<number[]>([]);
  const left = c.budget - opened.length;
  return (
    <Frame
      wide
      title={{ ar: "اختر أدلتك", en: "Choose your evidence" }[locale]}
      lead={left > 0 ? { ar: `يمكنك فتح ${c.budget} ملفات فقط من ${c.evidence.length}. المتبقي: ${left}`, en: `You may open only ${c.budget} of ${c.evidence.length} files. Left: ${left}` }[locale] : { ar: "انتهت الملفات المسموحة. حان وقت الاتهام.", en: "No files left. Time to accuse." }[locale]}
    >
      <ul className="grid gap-3 sm:grid-cols-2">
        {c.evidence.map((e, i) => (
          <li key={e.title.en}>
            {opened.includes(i) ? (
              <div className="veil h-full rounded-md border border-violet-soft bg-raised p-5">
                <p className="font-display font-semibold">{e.title[locale]}</p>
                <p className="mt-2">{e.body[locale]}</p>
              </div>
            ) : (
              <button className="choice h-full min-h-24 font-display font-semibold disabled:cursor-not-allowed disabled:opacity-45" disabled={left === 0} onClick={() => setOpened([...opened, i])}>{e.title[locale]}</button>
            )}
          </li>
        ))}
      </ul>
      <details className="mt-6">
        <summary className="py-2 text-violet-soft">{{ ar: "راجع أقوال المشتبه بهم", en: "Review the statements" }[locale]}</summary>
        <div className="mt-3"><Statements c={c} /></div>
      </details>
      <button className="btn btn-main mt-6" disabled={opened.length === 0} onClick={() => onDone(opened)}>{{ ar: "وجّه الاتهام", en: "Make an accusation" }[locale]}</button>
    </Frame>
  );
}

function Accuse({ c, opened, onDone }: { c: CaseContent; opened: number[]; onDone: (a: Record<string, number>) => void }) {
  const { locale, t } = useLocale();
  const [pick, setPick] = useState<Record<string, number>>({});
  const groups = [
    { key: "culprit", label: { ar: "من الفاعل؟", en: "Who did it?" }, options: c.suspects.map((s, i) => [i, s.name] as const) },
    { key: "method", label: { ar: "كيف دخل الغرفة؟", en: "How did they get in?" }, options: c.methods.map((m, i) => [i, m] as const) },
    { key: "proof", label: { ar: "أي دليل يثبت كذب روايته؟", en: "Which evidence proves their story false?" }, options: opened.map((i) => [i, c.evidence[i].title] as const) },
  ];
  return (
    <Frame title={{ ar: "اتهامك", en: "Your accusation" }[locale]}>
      <div className="grid gap-9">
        {groups.map((g) => (
          <fieldset key={g.key}>
            <legend className="mb-3 font-display text-lg font-semibold">{g.label[locale]}</legend>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {g.options.map(([i, name]) => (
                <button key={i} className="choice" aria-pressed={pick[g.key] === i} onClick={() => setPick({ ...pick, [g.key]: i })}>{name[locale]}</button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <button className="btn btn-main mt-8" disabled={Object.keys(pick).length < 3} onClick={() => onDone(pick)}>{t("play.showResult")}</button>
    </Frame>
  );
}
