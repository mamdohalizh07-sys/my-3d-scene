"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Completion } from "@/app/actions";
import { achievements } from "@/lib/achievements";
import { num } from "@/lib/i18n";
import { useLocale } from "./LocaleContext";
import { Meter } from "./ui";

export function ResultScreen({ slug, title, done, onRestart }: {
  slug: string; title: string; done: Extract<Completion, { ok: true }>; onRestart: () => void;
}) {
  const { locale, t } = useLocale();
  const { result } = done;
  const [shown, setShown] = useState(0);
  const [share, setShare] = useState<"result.share" | "result.copied" | "result.copyFailed">("result.share");

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let id = requestAnimationFrame(function step(now) {
      const p = calm ? 1 : Math.min(1, (now - start) / 1100);
      setShown(Math.round(result.score * (1 - (1 - p) ** 3)));
      if (p < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [result.score]);

  const onShare = async () => {
    const url = `${location.origin}/${locale}/experiences/${slug}`;
    const text = `${title}: ${result.headline[locale]} (${result.score}/100)`;
    if (navigator.share) {
      await navigator.share({ title: "ODDLY", text, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setShare("result.copied");
    } catch {
      setShare("result.copyFailed");
    }
  };

  return (
    <div className="wrap arrive pb-20 pt-10">
      <div className="grid gap-10 md:grid-cols-[auto_1fr] md:items-center md:gap-16">
        <div className="relative mx-auto grid size-52 place-items-center" data-testid="score" data-score={result.score}>
          <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="50" cy="50" r="46" fill="none" stroke="var(--color-line)" strokeWidth="3" />
            <circle cx="50" cy="50" r="46" fill="none" stroke="var(--color-violet-soft)" strokeWidth="3" pathLength="100" strokeDasharray={`${shown} 100`} />
          </svg>
          <p className="text-center">
            <span className="sr-only">{t("result.score")} {num(result.score, locale)}</span>
            <span className="nums block font-display text-6xl font-bold leading-none" aria-hidden>{num(shown, locale)}</span>
            <span className="mt-2 block text-sm text-mute" aria-hidden>{t("result.score")}</span>
          </p>
        </div>
        <div>
          <h1 className="text-4xl sm:text-5xl">{result.headline[locale]}</h1>
          <p className="mt-4 max-w-2xl text-lg text-mute">{result.summary[locale]}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button className="btn btn-main" onClick={onShare} aria-live="polite">{t(share)}</button>
            <button className="btn btn-line" onClick={onRestart}>{t("result.again")}</button>
            <Link className="btn btn-line" href={`/${locale}/experiences`}>{t("result.more")}</Link>
          </div>
        </div>
      </div>

      <div className="mt-12 rounded-panel border border-line bg-deep p-6">
        {done.guest ? (
          <div className="sm:flex sm:items-center sm:justify-between sm:gap-8">
            <div>
              <h2 className="text-xl">{t("result.guest")}</h2>
              <p className="mt-1 text-mute">{t("result.guestLead")}</p>
            </div>
            <Link className="btn btn-main mt-5 shrink-0 sm:mt-0" href={`/${locale}/register`}>{t("home.join")}</Link>
          </div>
        ) : (
          <>
            <p className={done.points ? "font-display text-xl font-bold text-good" : "text-mute"} data-testid="points">
              {done.points ? <><bdi className="nums">+{num(done.points, locale)}</bdi> {t("result.points")}</> : t("result.noPoints")}
            </p>
            {achievements.filter((a) => done.unlocked.includes(a.code)).map((a) => (
              <p key={a.code} className="mt-2">
                {t("result.unlocked")}: <strong>{a.name[locale]}</strong> <bdi className="nums text-good">+{num(a.points, locale)}</bdi>
              </p>
            ))}
          </>
        )}
      </div>

      <div className="mt-12 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {result.meters.map((m) => <Meter key={m.label.en} label={m.label[locale]} value={m.value} locale={locale} />)}
      </div>

      <h2 className="mt-14 text-2xl">{t("result.where")}</h2>
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {result.facts.map((f) => (
          <li key={f.title.en} className="grid gap-x-10 gap-y-1 py-5 md:grid-cols-[1fr_1.4fr]">
            <h3 className="flex items-start gap-3 text-lg">
              <svg viewBox="0 0 20 20" className={`mt-1 size-5 shrink-0 ${f.ok ? "text-good" : "text-bad"}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                {f.ok ? <path d="M4 10.5l4 4 8-9" /> : <path d="M5 5l10 10M15 5L5 15" />}
              </svg>
              {f.title[locale]}
            </h3>
            <p className="text-mute">{f.note[locale]}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
