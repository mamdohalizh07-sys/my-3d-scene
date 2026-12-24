"use client";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { generate, generateSchema, LENGTHS, STYLES, type Style } from "@/lib/generator";
import { num } from "@/lib/i18n";
import { RULES, type Platform } from "@/lib/platforms";
import { GUEST_CHECKS, HUNT_TARGETS, type HuntReply, type ResultRow } from "@/lib/types";
import { BackgroundHunt } from "./background-hunt";
import { call, fill, RequestError, useErrorText, useUi } from "./i18n";
import { GuestNames, NameList } from "./names";

const GUEST_MAX = 20;
type Length = (typeof LENGTHS)[number];
interface Reply { searchId: string; results: ResultRow[]; exhausted: boolean; limitedByQuota: boolean; remaining: number }

export function Hunt({ member, platforms, guestChecks = false }: { platforms: Platform[]; guestChecks?: boolean; member?: { maxBatch: number; genLeft: number; checkLeft: number; hunt: HuntReply | null } }) {
  const { t, locale } = useUi();
  const h = t.hunt;
  const errorText = useErrorText();
  const [platform, setPlatform] = useState<Platform>("tiktok");
  const [length, setLength] = useState<Length>(4);
  const [style, setStyle] = useState<Style>("random");
  const [slots, setSlots] = useState<string[]>(Array(6).fill(""));
  const [letters, setLetters] = useState(true);
  const [digits, setDigits] = useState(false);
  const [symbols, setSymbols] = useState<string[]>([]);
  const [only, setOnly] = useState("");
  const [include, setInclude] = useState("");
  const [exclude, setExclude] = useState("");
  const max = member?.maxBatch ?? GUEST_MAX;
  const [count, setCount] = useState(Math.min(20, max));
  const [left, setLeft] = useState({ gen: member?.genLeft ?? 0, check: member?.checkLeft ?? 0 });
  const [auto, setAuto] = useState(true);
  const [run, setRun] = useState(0);
  const [mode, setMode] = useState<"list" | "hunt">(member?.hunt?.hunt.status === "running" ? "hunt" : "list");
  const [target, setTarget] = useState<number>(10);
  const [hunting, setHunting] = useState(member?.hunt ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [guest, setGuest] = useState<{ platform: Platform; names: { username: string; score: number }[] } | null>(null);
  const [reply, setReply] = useState<Reply | null>(null);
  const [exhausted, setExhausted] = useState(false);
  const cells = useRef<(HTMLInputElement | null)[]>([]);
  const resultsRef = useRef<HTMLElement>(null);
  const rules = RULES[platform];
  const shown = slots.slice(0, length);
  const canHunt = !!member && rules.autoCheck;
  const autoHunt = canHunt && mode === "hunt";
  const huntRuns = hunting?.hunt.status === "running";

  function setSlot(i: number, raw: string) {
    // Pasting a whole word fills the boxes from here on.
    const chars = [...raw.toLowerCase()].filter((c) => /[a-z0-9]/.test(c) || rules.symbols.includes(c));
    setSlots((s) => {
      const next = [...s];
      if (!chars.length) next[i] = "";
      else if (raw.length > 2) chars.slice(0, length - i).forEach((c, k) => { next[i + k] = c; });
      else next[i] = chars[chars.length - 1];
      return next;
    });
    if (chars.length) cells.current[Math.min(i + (raw.length > 2 ? chars.length : 1), length - 1)]?.focus();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const parsed = generateSchema.safeParse({
      platform, length, style, count, letters, digits, only, include, exclude, slots: shown,
      symbols: style === "random" ? symbols.filter((s) => rules.symbols.includes(s)) : [],
    });
    if (!parsed.success) {
      setError(errorText(new RequestError(parsed.error.issues[0].message)));
      return;
    }
    if (autoHunt) {
      setBusy(true);
      try {
        setHunting((await call<{ latest: HuntReply }>("/api/hunts", "POST", { params: parsed.data, target })).latest);
        setReply(null);
        setExhausted(false);
      } catch (err) {
        setError(errorText(err));
        return;
      } finally {
        setBusy(false);
      }
    } else if (!member) {
      const r = generate(parsed.data);
      setRun((n) => n + 1);
      setGuest({ platform, names: r.candidates });
      setExhausted(r.exhausted);
    } else {
      setBusy(true);
      try {
        const r = await call<Reply>("/api/generate", "POST", parsed.data);
        setReply(r);
        if (!huntRuns) setHunting(null);
        setExhausted(r.exhausted);
        setLeft((l) => ({ ...l, gen: r.remaining }));
      } catch (err) {
        setError(errorText(err));
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    // On phones the results sit below the form.
    requestAnimationFrame(() => {
      resultsRef.current?.focus({ preventScroll: true });
      if (innerWidth < 900) resultsRef.current?.scrollIntoView();
    });
  }

  const total = member ? reply?.results.length : guest?.names.length;
  const seg = <T extends string | number>(name: string, values: readonly T[], value: T, set: (v: T) => void, label: (v: T) => React.ReactNode) => (
    <div className="seg">
      {values.map((v) => (
        <label key={v}><input type="radio" name={name} checked={v === value} onChange={() => set(v)} /><span>{label(v)}</span></label>
      ))}
    </div>
  );

  return (
    <div className="hunt">
      <form className="panel form" onSubmit={submit} noValidate>
        <fieldset><legend className="legend">{h.platform}</legend>
          {seg("platform", platforms, platform, setPlatform, (p) => RULES[p].label)}
        </fieldset>
        {canHunt && (
          <fieldset><legend className="legend">{t.autoHunt.how}</legend>
            {seg("mode", ["list", "hunt"] as const, mode, setMode, (m) => m === "hunt" ? <>{t.autoHunt.mode}<small>{t.autoHunt.modeHint}</small></> : <>{t.autoHunt.list}<small>{t.autoHunt.listHint}</small></>)}
          </fieldset>
        )}
        <fieldset><legend className="legend">{h.length}</legend>
          {seg("length", LENGTHS, length, setLength, (n) => h.lengths[n])}
        </fieldset>
        <fieldset><legend className="legend">{h.slots}</legend>
          <div className="slots">
            {shown.map((c, i) => (
              <input key={i} ref={(el) => { cells.current[i] = el; }} value={c} placeholder="•" aria-label={fill(h.slotLabel, { n: i + 1 })}
                autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} inputMode="text"
                onChange={(e) => setSlot(i, e.target.value)} onFocus={(e) => e.target.select()}
                onKeyDown={(e) => { if (e.key === "Backspace" && !c && i) cells.current[i - 1]?.focus(); }} />
            ))}
          </div>
          <div className="row between">
            <p className="small muted">{h.slotsHint}</p>
            {shown.some(Boolean) && <button type="button" className="btn sm" onClick={() => setSlots(Array(6).fill(""))}>{h.clearSlots}</button>}
          </div>
        </fieldset>
        <fieldset><legend className="legend">{h.style}</legend>
          {seg("style", STYLES, style, setStyle, (s) => <>{h.styles[s]}<small>{h.styleHints[s]}</small></>)}
        </fieldset>
        <fieldset><legend className="legend">{h.chars}</legend>
          <div className="row" style={{ rowGap: 0 }}>
            <label className="check"><input type="checkbox" checked={letters} onChange={(e) => setLetters(e.target.checked)} />{h.letters}</label>
            <label className="check"><input type="checkbox" checked={digits} onChange={(e) => setDigits(e.target.checked)} />{h.digits}</label>
            {style === "random" && rules.symbols.map((s) => {
              const [a, b] = h.symbol.split("{s}");
              return (
                <label className="check" key={s}>
                  <input type="checkbox" checked={symbols.includes(s)} onChange={(e) => setSymbols((x) => (e.target.checked ? [...x, s] : x.filter((y) => y !== s)))} />
                  <span>{a}<b className="mono">{s}</b>{b}</span>
                </label>
              );
            })}
          </div>
          {style !== "random" && <p className="small muted">{h.symbolsRandomOnly}</p>}
        </fieldset>
        <details>
          <summary>{h.advanced}</summary>
          <div className="stack" style={{ paddingTop: ".5rem" }}>
            {([["only", only, setOnly, h.only, h.onlyHint], ["include", include, setInclude, h.include, h.includeHint], ["exclude", exclude, setExclude, h.exclude, h.excludeHint]] as const).map(([id, v, set, label, hint]) => (
              <div className="field" key={id}>
                <label htmlFor={`f-${id}`}>{label}</label>
                <input id={`f-${id}`} className="input code" value={v} maxLength={36} onChange={(e) => set(e.target.value)} aria-describedby={`f-${id}-h`} autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} />
                <p id={`f-${id}-h`} className="small muted">{hint}</p>
              </div>
            ))}
          </div>
        </details>
        {autoHunt ? (
          <div className="field">
            <label htmlFor="f-target">{t.autoHunt.target}</label>
            <select id="f-target" className="input" value={target} onChange={(e) => setTarget(Number(e.target.value))}>
              {HUNT_TARGETS.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <p className="small muted">{t.autoHunt.cost}</p>
          </div>
        ) : <div className="field">
          <label htmlFor="f-count">{h.count}</label>
          <select id="f-count" className="input" value={count} onChange={(e) => setCount(Number(e.target.value))}>
            {[...new Set([10, 20, 50, 100, 200, 500, max])].filter((n) => n <= max).sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>}
        {!autoHunt && rules.autoCheck && (member || guestChecks) && (
          <label className="check"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />{h.autoCheck}</label>
        )}
        {error && <p className="msg err" role="alert">{error}</p>}
        <button className="btn primary block" disabled={busy || (autoHunt && huntRuns)}>{busy || (autoHunt && huntRuns) ? <><span className="spin" aria-hidden="true" />{autoHunt ? t.autoHunt.running : h.working}</> : h.submit}</button>
        <p className="small muted">{member ? fill(h.remaining, { gen: num(left.gen), check: num(left.check) }) : `${fill(h.guestNote, { n: GUEST_MAX })}${guestChecks ? ` ${fill(h.guestChecks, { n: GUEST_CHECKS })}` : ""}`}</p>
      </form>

      <section className="stack" ref={resultsRef} tabIndex={-1} aria-labelledby="results-title" style={{ outline: "none", scrollMarginTop: 80 }}>
        <div className="row between">
          <h2 id="results-title">{h.resultsTitle}</h2>
          {total !== undefined && total > 0 && <span className="muted small" role="status">{fill(h.found, { n: num(total) })}</span>}
        </div>
        <p className="msg warn small">{h.modes[platform]}</p>
        {reply?.limitedByQuota && <p className="msg warn">{h.limited}</p>}
        {total === 0 ? <p className="msg warn" role="status">{h.none}</p> : exhausted && total !== undefined && <p className="msg">{h.exhausted}</p>}
        {hunting && member && (
          <BackgroundHunt value={hunting} onChange={setHunting} onLeft={(l) => setLeft((x) => ({ ...x, ...l }))} />
        )}
        {total === undefined && !hunting && <div className="panel empty"><p>{h.empty}</p></div>}
        {!member && !!total && (
          <><GuestNames key={run} platform={guest!.platform} auto={auto} names={guest!.names} canCheck={guestChecks && RULES[guest!.platform].autoCheck} /><Link className="btn" href={`/${locale}/signup`}>{h.guestCta}</Link></>
        )}
        {member && !!total && <NameList key={reply!.searchId} auto={auto && left.check > 0} initial={reply!.results} onQuota={(check) => setLeft((l) => ({ ...l, check }))} />}
      </section>
    </div>
  );
}
