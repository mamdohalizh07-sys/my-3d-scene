"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { useLocale } from "@/components/LocaleContext";
import type { L } from "@/lib/i18n";
import { Frame } from "../Frame";
import type { PlayerProps } from "../types";

const Penrose = dynamic(() => import("./Penrose"), { ssr: false });

type Slider = { key: string; title: L; min: number; max: number; from: number; truth: number; draw: (v: number, reveal: boolean) => ReactNode };

/** Arrowheads turned outward (wings = 1) or inward (-1). */
const arrow = (y: number, len: number, wings: number, reveal: boolean) => {
  const a = 300 - len / 2, b = 300 + len / 2, w = 26 * wings;
  return (
    <g stroke="#efedf8" strokeWidth="4" strokeLinecap="round" fill="none">
      <path d={`M${a} ${y}H${b}`} />
      {!reveal && <path d={`M${a - w} ${y - 24}L${a} ${y}L${a - w} ${y + 24}M${b + w} ${y - 24}L${b} ${y}L${b + w} ${y + 24}`} />}
    </g>
  );
};
const petals = (cx: number, n: number, dist: number, r: number) =>
  Array.from({ length: n }, (_, i) => <circle key={i} cx={cx + Math.cos((i / n) * 2 * Math.PI) * dist} cy={140 + Math.sin((i / n) * 2 * Math.PI) * dist} r={r} fill="#5d57a8" />);
const guide = { stroke: "#4aa8ff", strokeWidth: 2, strokeDasharray: "6 6" };
const grey = (v: number) => `rgb(${v} ${v} ${v})`;

const sliders: Slider[] = [
  {
    key: "line", min: 130, max: 280, from: 140, truth: 200,
    title: { ar: "اجعل الخط السفلي بطول الخط العلوي", en: "Make the lower line as long as the upper one" },
    draw: (v, reveal) => (
      <>
        {arrow(85, 200, 1, reveal)}
        {arrow(195, v, -1, reveal)}
        {reveal && <path d="M200 40V240M400 40V240" {...guide} />}
      </>
    ),
  },
  {
    key: "circle", min: 15, max: 50, from: 48, truth: 30,
    title: { ar: "اجعل الدائرة اليمنى بحجم اليسرى", en: "Make the right circle the same size as the left one" },
    draw: (v, reveal) => (
      <>
        {!reveal && petals(165, 6, 88, 38)}
        <circle cx="165" cy="140" r="30" fill="#ffb86b" />
        {!reveal && petals(440, 9, 62, 9)}
        <circle cx="440" cy="140" r={v} fill="#ffb86b" />
        {reveal && <><circle cx="440" cy="140" r="30" fill="none" {...guide} /><path d="M165 110H440M165 170H440" {...guide} /></>}
      </>
    ),
  },
  {
    key: "grey", min: 60, max: 200, from: 66, truth: 128,
    title: { ar: "اجعل المربع الأيمن بلون الأيسر", en: "Match the right square to the left one" },
    draw: (v, reveal) => (
      <>
        <rect width="300" height="280" fill={reveal ? "#0b0914" : "#121212"} /><rect x="300" width="300" height="280" fill={reveal ? "#0b0914" : "#e9e9e9"} />
        <rect x={reveal ? 200 : 100} y="90" width="100" height="100" fill={grey(128)} />
        <rect x={reveal ? 300 : 400} y="90" width="100" height="100" fill={grey(v)} />
      </>
    ),
  },
];

export default function IllusionPlayer({ stage, advance }: PlayerProps) {
  if (stage < sliders.length) return <Adjust s={sliders[stage]} onDone={(v) => advance({ [sliders[stage].key]: v })} />;
  return <Penrose onDone={(penrose) => advance({ penrose })} />;
}

function Adjust({ s, onDone }: { s: Slider; onDone: (v: number) => void }) {
  const { locale, t } = useLocale();
  const [v, setV] = useState(s.from);
  const [reveal, setReveal] = useState(false);
  const off = Math.round(((v - s.truth) / s.truth) * 100);
  return (
    <Frame wide title={s.title[locale]} lead={{ ar: "حرّك المؤشر حتى يبدوا متساويين لعينك. لا مسطرة ولا أصابع على الشاشة.", en: "Move the slider until they look equal to you. No rulers, no fingers on the screen." }[locale]}>
      <svg viewBox="0 0 600 280" className="w-full rounded-panel border border-line bg-deep" role="img" aria-label={s.title[locale]}>{s.draw(v, reveal)}</svg>
      <div className="mx-auto mt-6 max-w-xl">
        {!reveal ? (
          <>
            <input type="range" dir="ltr" min={s.min} max={s.max} step={s.key === "circle" ? 0.5 : 1} value={v} aria-label={s.title[locale]} aria-valuetext={`${v}`} onChange={(e) => setV(Number(e.target.value))} />
            <button className="btn btn-main mt-4 w-full" onClick={() => setReveal(true)}>{{ ar: "يبدوان متساويين. اكشف الحقيقة", en: "They look equal. Reveal the truth" }[locale]}</button>
          </>
        ) : (
          <div className="veil text-center" aria-live="polite">
            <p className="text-xl">
              {off === 0 ? { ar: "متساويان تماماً. عينك دقيقة.", en: "Exactly equal. Sharp eye." }[locale] : <>{{ ar: "الفارق الحقيقي", en: "The real gap is" }[locale]} <bdi className="nums font-semibold" dir="ltr">{off > 0 ? "+" : ""}{off}%</bdi></>}
            </p>
            <button className="btn btn-main mt-4" onClick={() => onDone(v)}>{t("play.next")}</button>
          </div>
        )}
      </div>
    </Frame>
  );
}
