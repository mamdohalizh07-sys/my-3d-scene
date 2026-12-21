"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/LocaleContext";
import type { PlayerProps } from "../types";
import type { WorldContent } from "./content";
import { createWorld, type World } from "./scene";

export default function WorldPlayer({ content, stage, answers, advance }: PlayerProps<WorldContent>) {
  const { locale } = useLocale();
  const host = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const picks = (answers.picks as number[] | undefined) ?? [];
  const visited = (answers.visited as number[] | undefined) ?? [];
  const [near, setNear] = useState<number | null>(null);

  const approach = useCallback((i: number) => {
    world.current?.visit(i);
    setNear(i);
  }, []);
  const entry = useRef({ visited, approach });

  useEffect(() => {
    const w = createWorld(host.current!, entry.current.visited, (i) => entry.current.approach(i));
    world.current = w;
    return () => w?.dispose();
  }, []);

  const star = near === null ? null : content.stars[near];
  const answer = (choice: number) => {
    // Answers are stored in star order so the visiting order does not matter.
    const next = [...(picks.length ? picks : content.stars.map(() => -1))];
    next[near!] = choice;
    world.current?.light(near!);
    setNear(null);
    advance({ picks: next, visited: [...visited, near] });
  };

  return (
    <div className="relative flex min-h-[34rem] flex-1 flex-col justify-end">
      <div ref={host} className="absolute inset-0 touch-none" />
      <div className="wrap pointer-events-none relative pb-8 pt-72">
        {star ? (
          <div className="arrive pointer-events-auto max-w-xl rounded-panel border border-line bg-void/90 p-6">
            <h1 className="text-2xl">{star.name[locale]}</h1>
            <p className="mt-2 text-mute">{star.story[locale]}</p>
            <h2 className="mt-5 text-lg">{star.question[locale]}</h2>
            <div className="mt-3 grid gap-2">
              {star.choices.map((c, i) => <button key={i} className="choice min-h-12" onClick={() => answer(i)}>{c[locale]}</button>)}
            </div>
          </div>
        ) : (
          <div className="pointer-events-auto max-w-3xl">
            <h1 className="text-2xl sm:text-3xl">{stage === 0 ? { ar: "مكتبة النجوم المنطفئة", en: "The Library of Dead Stars" }[locale] : { ar: "اختر نجمة أخرى", en: "Choose another star" }[locale]}</h1>
            {stage === 0 && <p className="mt-2 max-w-xl">{content.opening[locale]}</p>}
            <div className="mt-5 flex flex-wrap gap-2">
              {content.stars.map((s, i) => (
                <button key={i} className="btn btn-line btn-small" disabled={visited.includes(i)} onClick={() => approach(i)}>{s.name[locale]}</button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
