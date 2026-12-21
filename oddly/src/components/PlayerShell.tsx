"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { completeExperience, saveProgress, type Completion } from "@/app/actions";
import { players } from "@/experiences/players";
import type { Answers, SavedState } from "@/experiences/types";
import { num } from "@/lib/i18n";
import { keepResult, readState, writeState } from "@/lib/local";
import { useLocale } from "./LocaleContext";
import type { PlayerShellProps } from "./Player";
import { ResultScreen } from "./ResultScreen";

const START: SavedState = { stage: 0, answers: {} };

export default function PlayerShell({ slug, title, engine, content, saved, signedIn }: PlayerShellProps) {
  const { locale, t } = useLocale();
  const { Player, stages, keep } = players[engine];
  const total = stages(content);
  const [state, setState] = useState<SavedState>(() => {
    const from = signedIn ? saved : readState(slug);
    return from && from.stage < total ? from : START;
  });
  const [phase, setPhase] = useState<"play" | "scoring" | "failed">("play");
  const [done, setDone] = useState<Extract<Completion, { ok: true }> | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  // Keyboard and screen-reader users land on the new stage, not on a removed button.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    scrollTo({ top: 0 });
    area.current?.focus({ preventScroll: true });
  }, [state.stage, done]);

  const persist = (next: SavedState) => {
    if (signedIn) saveProgress(slug, next).catch(() => {});
    else writeState(slug, next);
  };

  const finish = async (answers: Answers) => {
    setPhase("scoring");
    const outcome = await completeExperience(slug, answers).catch(() => ({ ok: false }) as const);
    if (!outcome.ok) return setPhase("failed");
    if (outcome.guest) {
      keepResult(slug, outcome.result.score, answers);
      writeState(slug, null);
    }
    setDone(outcome);
  };

  const advance = (patch: Answers) => {
    const answers = { ...state.answers, ...patch };
    if (state.stage + 1 < total) {
      const next = { stage: state.stage + 1, answers };
      setState(next);
      persist(next);
    } else {
      setState({ ...state, answers });
      void finish(answers);
    }
  };

  const restart = () => {
    setDone(null);
    setPhase("play");
    setState(START);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="wrap flex h-18 shrink-0 items-center justify-between gap-6">
        <p className="truncate font-display font-semibold">{title}</p>
        <Link href={`/${locale}/experiences/${slug}`} className="btn btn-line btn-small shrink-0">{t("exp.exit")}</Link>
      </div>
      {!done && (
        <div className="wrap">
          <div className="flex gap-1.5" role="progressbar" aria-label={t("exp.stage")} aria-valuemin={1} aria-valuemax={total} aria-valuenow={state.stage + 1}>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i < state.stage ? "bg-violet" : i === state.stage ? "bg-violet-soft" : "bg-line"}`} />
            ))}
          </div>
          <p className="nums mt-3 text-sm text-mute" aria-hidden>{t("exp.stage")} {num(state.stage + 1, locale)} {t("exp.of")} {num(total, locale)}</p>
        </div>
      )}
      <div ref={area} tabIndex={-1} className="flex flex-1 flex-col outline-none">
        {done ? (
          <ResultScreen slug={slug} title={title} done={done} onRestart={restart} />
        ) : phase === "play" ? (
          <div key={keep ? "keep" : state.stage} className="arrive flex flex-1 flex-col">
            <Player content={content} stage={state.stage} answers={state.answers} advance={advance} />
          </div>
        ) : (
          <div className="grid flex-1 place-content-center gap-5 px-5 text-center" role="status">
            {phase === "scoring" ? <p className="text-xl">{t("play.scoring")}</p> : (
              <>
                <p className="text-xl">{t("play.failed")}</p>
                <button className="btn btn-main" onClick={() => finish(state.answers)}>{t("play.retry")}</button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
