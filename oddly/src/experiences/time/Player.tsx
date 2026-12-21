"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/LocaleContext";
import { Frame } from "../Frame";
import type { PlayerProps } from "../types";

const TARGETS = [5, 10, 15];
const VISIBLE = 2;
/** Second round only: a pulse a quarter faster than a real second. */
const FALSE_BEAT = "760ms";

export default function TimePlayer({ stage, answers, advance }: PlayerProps) {
  const { locale, t } = useLocale();
  const target = TARGETS[stage];
  const start = useRef(0);
  const [phase, setPhase] = useState<"ready" | "running" | "stopped">("ready");
  const [clock, setClock] = useState(0);
  const stops = (answers.stops as number[] | undefined) ?? [];

  useEffect(() => {
    if (phase !== "running") return;
    let id = requestAnimationFrame(function tick(now) {
      setClock(Math.max(0, now - start.current) / 1000);
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [phase]);

  const press = () => {
    if (phase === "ready") {
      start.current = performance.now();
      setClock(0);
      setPhase("running");
    } else if (phase === "running") {
      const s = (performance.now() - start.current) / 1000;
      if (s < 0.4) return; // a double tap, not an answer
      setClock(s);
      setPhase("stopped");
    }
  };

  const hidden = phase === "running" && clock > VISIBLE;
  const copy = { ar: target > 10 ? "ثانية" : "ثوانٍ", en: "seconds" }[locale];
  const leads = [
    { ar: "تختفي الساعة بعد ثانيتين. اضغط عندما تشعر أن الوقت حان.", en: "The clock disappears after two seconds. Press when you feel the time is up." },
    { ar: "هذه المرة ينبض الضوء. لا تصدّقه.", en: "This time a light pulses. Do not believe it." },
    { ar: "الجولة الأخيرة، والأطول.", en: "The last round, and the longest." },
  ];
  return (
    <Frame title={{ ar: `أوقف الساعة عند ${target} ${copy}`, en: `Stop the clock at ${target} ${copy}` }[locale]} lead={leads[stage][locale]}>
      <button
        onClick={press}
        disabled={phase === "stopped"}
        className="relative mx-auto grid aspect-square w-full max-w-80 touch-manipulation select-none place-items-center rounded-full border-2 border-line bg-deep transition-colors hover:border-violet-soft disabled:cursor-default"
        data-testid="clock"
      >
        {phase === "running" && stage === 1 && <span className="absolute inset-4 rounded-full bg-blue/25" style={{ animation: `lie ${FALSE_BEAT} ease-out infinite` }} />}
        <span className="relative text-center">
          <span className="nums block font-display text-6xl font-bold leading-none" dir="ltr">{hidden ? "?" : clock.toFixed(2)}</span>
          <span className="mt-3 block text-mute">
            {phase === "ready" ? { ar: "شغّل الساعة", en: "Start the clock" }[locale] : phase === "running" ? { ar: "أوقفها", en: "Stop it" }[locale] : { ar: "توقفت", en: "Stopped" }[locale]}
          </span>
        </span>
      </button>
      <style>{"@keyframes lie { from { opacity: 1; transform: scale(.92) } to { opacity: 0; transform: scale(1.04) } }"}</style>
      <div className="mt-8 min-h-28 text-center" aria-live="polite">
        {phase === "stopped" && (
          <>
            <p className="text-lg">
              {{ ar: "الفارق", en: "Off by" }[locale]} <bdi className="nums font-semibold" dir="ltr">{(clock - target >= 0 ? "+" : "") + (clock - target).toFixed(2)}</bdi> {{ ar: "ثانية", en: "seconds" }[locale]}
            </p>
            <button className="btn btn-main mt-4" onClick={() => advance({ stops: [...stops, clock] })}>{t(stage < 2 ? "play.next" : "play.showResult")}</button>
          </>
        )}
      </div>
    </Frame>
  );
}
