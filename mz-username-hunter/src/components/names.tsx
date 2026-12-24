"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { RULES } from "@/lib/platforms";
import { CHECK_BATCH, isLikelyFree, type CheckReply, type GuestCheckReply, type NoticeReason, type ResultRow } from "@/lib/types";
import { call, fill, RequestError, Time, useErrorText, useUi } from "./i18n";
import { Icon } from "./icons";
import { StatusTag } from "./status";

function useCopy() {
  const { t, toast } = useUi();
  return useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(t.result.copied);
    } catch {
      toast(t.result.copyFailed);
    }
  }, [t, toast]);
}

/** Runs once after the list appears; leaving before that cancels it. */
function useAutoStart(on: boolean, start: () => void) {
  const run = useEffectEvent(start);
  const [wanted] = useState(on); // later changes of the switch are for the next list
  useEffect(() => {
    if (!wanted) return;
    const id = setTimeout(() => run(), 0);
    return () => clearTimeout(id);
  }, [wanted]);
}

/**
 * Sends names to be checked, slice by slice, waiting whenever the site-wide pace is used up.
 * Resolves to the reason when the platform asked us to slow down, else null.
 */
async function runChecks(ids: string[], o: {
  halted: () => boolean; onReply: (reply: CheckReply) => void;
  onSend?: (ids: string[]) => void; onWait?: (on: boolean) => void;
}): Promise<NoticeReason | null> {
  let queue = ids;
  let waits = 0;
  while (queue.length && !o.halted()) {
    const slice = queue.slice(0, CHECK_BATCH);
    o.onSend?.(slice);
    const reply = await call<CheckReply>("/api/check", "POST", { ids: slice });
    o.onReply(reply);
    const answered = new Set(reply.results.map((r) => r.row.id));
    queue = queue.filter((id) => !answered.has(id));
    // Carrying on after one of these would only fail.
    const problem = reply.results.find((r) => r.notice && ["paused", "blocked", "rate_limited", "disabled", "network_error"].includes(r.notice));
    if (problem) return problem.notice;
    if (reply.stopped === "quota") throw new RequestError("quota_check");
    if (reply.stopped === "busy") {
      // The pace resets every minute: wait for it, then go on.
      if (++waits > 8) throw new RequestError("too_many_requests");
      o.onWait?.(true);
      for (let i = 0; i < 20 && !o.halted(); i++) await new Promise((r) => setTimeout(r, 500));
      o.onWait?.(false);
      continue;
    }
    waits = 0;
    if (!answered.size) return null;
  }
  return null;
}

/** The switch that leaves only names likely to be free, and says what it hides. */
function OnlyFree({ on, set, free, taken, open, working }: { on: boolean; set: (v: boolean) => void; free: number; taken: number; open: number; working: boolean }) {
  const { t } = useUi();
  return (
    <div className="stack" style={{ gap: ".25rem" }}>
      <label className="check"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />{t.result.onlyFree}</label>
      <p className="small muted" role="status">{fill(t.result.freeCount, { free, taken, open })}</p>
      {on && !free && !working && <p className="msg small">{t.result.noneFree}</p>}
    </div>
  );
}

/** Names from the guest trial: nothing is stored, a check answers on the spot. */
export function GuestNames({ names, canCheck, auto }: { names: { username: string; score: number }[]; canCheck: boolean; auto: boolean }) {
  const { t } = useUi();
  const errorText = useErrorText();
  const copy = useCopy();
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  const [answers, setAnswers] = useState<Record<string, GuestCheckReply>>({});
  const [onlyFree, setOnlyFree] = useState(auto && canCheck);
  const known = Object.values(answers);
  const free = known.filter(isLikelyFree).length;
  const taken = known.filter((a) => a.status === "taken").length;
  const gone = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);

  /** Three at a time. The first refusal ends the run and is explained once. */
  async function check(list: string[]) {
    const queue = [...list];
    let halted = false;
    setRunning(true);
    setMessage("");
    const mark = (u: string, on: boolean) => setBusy((b) => { const n = new Set(b); if (on) n.add(u); else n.delete(u); return n; });
    const halt = (text: string) => { halted = true; setMessage(text); };
    await Promise.all(Array.from({ length: Math.min(3, queue.length) }, async () => {
      while (queue.length && !halted && !gone.current) {
        const username = queue.shift()!;
        mark(username, true);
        try {
          const r = await call<GuestCheckReply>("/api/guest-check", "POST", { username });
          if (r.completed) setAnswers((a) => ({ ...a, [username]: r }));
          else halt(t.reason[r.reason]);
        } catch (e) {
          halt(errorText(e));
        }
        mark(username, false);
      }
    }));
    setRunning(false);
  }
  useAutoStart(auto && canCheck, () => check(names.map((n) => n.username)));

  return (
    <div className="stack">
      {message && <p className="msg warn small" role="status">{message}</p>}
      {(onlyFree || known.length > 0) && <OnlyFree on={onlyFree} set={setOnlyFree} free={free} taken={taken} open={names.length - free - taken} working={running || (!known.length && !message)} />}
      <ul className="names guest">
        {names.filter((n) => !onlyFree || (answers[n.username] && isLikelyFree(answers[n.username]))).map((n) => {
          const a = answers[n.username];
          return (
            <li className="name" key={n.username} data-name={n.username}>
              <div>
                <div className="handle">{n.username}</div>
                <div className="meta"><StatusTag t={t} status={a?.status ?? "unchecked"} likely={!!a && isLikelyFree(a)} /> <span title={t.result.scoreHint}>{fill(t.result.score, { n: n.score })}</span>{a && <><br />{t.reason[a.reason]}</>}</div>
              </div>
              <div className="row" style={{ flexWrap: "nowrap", gap: ".25rem" }}>
                {canCheck && !a && (
                  <button type="button" className="btn sm" disabled={running} aria-label={`${t.result.check}: ${n.username}`} onClick={() => check([n.username])}>
                    {busy.has(n.username) ? <><span className="spin" aria-hidden="true" />{t.result.checking}</> : t.result.check}
                  </button>
                )}
                {a?.status === "unconfirmed" && (
                  <a className="btn sm" href={RULES.tiktok.profileUrl(n.username)} target="_blank" rel="noopener noreferrer" aria-label={`${t.result.openTikTok}: ${n.username}`}>{t.result.openTikTok}</a>
                )}
                <button type="button" className="icon" aria-label={`${t.result.copy} ${n.username}`} title={t.result.copy} onClick={() => copy(n.username)}><Icon name="copy" /></button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function NameList({ initial, onQuota, dropUnfavorited, auto = false, live = false }: {
  /** `initial` keeps growing: add its new names to the list. */
  live?: boolean;
  /** Check every unchecked name as soon as the list appears. */
  auto?: boolean; initial: ResultRow[]; onQuota?: (remaining: number) => void; dropUnfavorited?: boolean;
}) {
  const { t, toast } = useUi();
  const router = useRouter();
  const errorText = useErrorText();
  const copy = useCopy();
  const [rows, setRows] = useState(initial);
  const [given, setGiven] = useState(initial);
  if (live && given !== initial) {
    setGiven(initial);
    setRows((rs) => [...rs, ...initial.filter((r) => !given.some((g) => g.id === r.id))]);
  }
  const [onlyFree, setOnlyFree] = useState(auto && initial.some((r) => RULES[r.platform].autoCheck));
  const free = rows.filter(isLikelyFree).length;
  const taken = rows.filter((r) => r.last_checked_at && r.status === "taken").length;
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [manual, setManual] = useState<ResultRow | null>(null);
  const stop = useRef(false);
  useEffect(() => () => { stop.current = true; }, []);

  const patch = (row: ResultRow) => setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, ...row } : r)));
  const noteText = (reason: NoticeReason, wait?: number) => fill(t.reason[reason], { n: wait ?? 0 });

  async function check(list: ResultRow[]) {
    stop.current = false;
    const many = list.length > 1;
    if (many) setProgress({ done: 0, total: list.length });
    let done = 0;
    let told = false;
    try {
      const problem = await runChecks(list.map((r) => r.id), {
        halted: () => stop.current,
        onWait: (on) => { if (on && !told) { told = true; toast(t.result.pacing); } },
        onSend: (ids) => {
          setBusy(new Set(ids));
          setNotes((n) => Object.fromEntries(Object.entries(n).filter(([id]) => !ids.includes(id))));
        },
        onReply: (reply) => {
          for (const r of reply.results) {
            patch(r.row);
            if (r.notice) setNotes((n) => ({ ...n, [r.row.id]: noteText(r.notice!, r.waitSeconds) }));
          }
          done += reply.results.length;
          if (many) setProgress({ done, total: list.length });
          if (reply.remaining !== null) onQuota?.(reply.remaining);
        },
      });
      if (many && problem) toast(noteText(problem));
      else if (many && !stop.current) toast(fill(t.result.checkDone, { n: done }));
    } catch (e) {
      toast(errorText(e));
    } finally {
      setBusy(new Set());
      setProgress(null);
    }
  }

  async function toggleFavorite(r: ResultRow) {
    const on = !r.is_favorite;
    patch({ ...r, is_favorite: on });
    try {
      await call(`/api/favorites/${r.id}`, on ? "PUT" : "DELETE");
      if (!on && dropUnfavorited) {
        setRows((rs) => rs.filter((x) => x.id !== r.id));
        router.refresh();
      }
      toast(on ? t.result.favAdded : t.result.favRemoved);
    } catch (e) {
      patch({ ...r, is_favorite: !on });
      toast(errorText(e));
    }
  }

  async function remove(r: ResultRow) {
    try {
      await call(`/api/results/${r.id}`, "DELETE");
      setRows((rs) => rs.filter((x) => x.id !== r.id));
      toast(fill(t.result.removed, { name: r.username }));
      router.refresh();
    } catch (e) {
      toast(errorText(e));
    }
  }

  const checkable = rows.filter((r) => RULES[r.platform].autoCheck && !r.last_checked_at);
  useAutoStart(auto && checkable.length > 0, () => check(checkable));

  return (
    <div className="stack">
      {(checkable.length > 1 || progress) && (
        <div className="row" aria-live="polite">
          {progress ? (
            <>
              <span className="row small"><span className="spin" aria-hidden="true" />{fill(t.result.checkProgress, progress)}</span>
              <button type="button" className="btn sm" onClick={() => { stop.current = true; }}>{t.result.stop}</button>
            </>
          ) : (
            <button type="button" className="btn sm" disabled={busy.size > 0} onClick={() => check(checkable)}>{fill(t.result.checkAll, { n: checkable.length })}</button>
          )}
        </div>
      )}
      {(onlyFree || (free > 0 && free < rows.length)) && (
        <OnlyFree on={onlyFree} set={setOnlyFree} free={free} taken={taken} open={rows.length - free - taken} working={!!progress || rows.every((r) => !r.last_checked_at)} />
      )}
      <ul className="names">
        {rows.filter((r) => !onlyFree || isLikelyFree(r)).map((r) => {
          const working = busy.has(r.id);
          const auto = RULES[r.platform].autoCheck;
          const act = (label: string) => ({ type: "button" as const, className: "icon", "aria-label": `${label}: ${r.username}`, title: label });
          return (
            <li className="name" key={r.id} data-name={r.username}>
              <div>
                <div className="handle">{r.username}</div>
                <div className="meta">
                  {RULES[r.platform].label}<span aria-hidden="true"> · </span><span title={t.result.scoreHint}>{fill(t.result.score, { n: r.score })}</span>
                  <br />{t.reason[r.reason]}
                  {r.last_checked_at && <><br />{t.result.lastChecked}: <Time iso={r.last_checked_at} /></>}
                </div>
              </div>
              <StatusTag t={t} status={r.last_checked_at ? r.status : "unchecked"} likely={isLikelyFree(r)} />
              <div className="acts">
                {auto && (
                  <button type="button" className="btn sm" disabled={busy.size > 0 || !!progress} aria-label={`${r.last_checked_at ? t.result.recheck : t.result.check}: ${r.username}`} onClick={() => check([r])}>
                    {working ? <><span className="spin" aria-hidden="true" />{t.result.checking}</> : r.last_checked_at ? t.result.recheck : t.result.check}
                  </button>
                )}
                <button type="button" className="btn sm" aria-label={`${t.result.manual}: ${r.username}`} onClick={() => setManual(r)}>
                  {!auto && r.last_checked_at ? t.result.recheck : t.result.manual}
                </button>
                <span className="grow" />
                <button {...act(r.is_favorite ? t.result.unfavorite : t.result.favorite)} aria-pressed={!!r.is_favorite} onClick={() => toggleFavorite(r)}><Icon name="star" /></button>
                <button {...act(t.result.copy)} onClick={() => copy(r.username)}><Icon name="copy" /></button>
                <a className="icon" href={RULES[r.platform].profileUrl(r.username)} target="_blank" rel="noopener noreferrer" aria-label={`${t.result.open}: ${r.username}`} title={t.result.open}><Icon name="external" /></a>
                <button {...act(t.result.remove)} onClick={() => remove(r)}><Icon name="trash" /></button>
              </div>
              {notes[r.id] && <p className="note" role="status">{notes[r.id]}</p>}
            </li>
          );
        })}
      </ul>
      {manual && <ManualDialog row={manual} onClose={() => setManual(null)} onSaved={(row) => {
        patch(row);
        setNotes((n) => Object.fromEntries(Object.entries(n).filter(([id]) => id !== row.id)));
        toast(t.manual.recorded);
      }} />}
    </div>
  );
}

function ManualDialog({ row, onClose, onSaved }: { row: ResultRow; onClose: () => void; onSaved: (r: ResultRow) => void }) {
  const { t } = useUi();
  const errorText = useErrorText();
  const copy = useCopy();
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { ref.current?.showModal(); }, []);

  async function save(outcome: "available" | "taken") {
    setBusy(true);
    setError("");
    try {
      const { row: updated } = await call<{ row: ResultRow }>(`/api/results/${row.id}`, "PATCH", { outcome });
      onSaved(updated);
      ref.current?.close();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }
  const [before, after] = t.manual.title.split("{name}");
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="manual-title">
      <div className="stack">
        <h2 id="manual-title">{before}<span className="mono">{row.username}</span>{after}</h2>
        <p className="muted">{t.manual.intro}</p>
        <ol className="steps">{t.manual[row.platform].map((s) => <li key={s}><span>{s}</span></li>)}</ol>
        <button type="button" className="btn" onClick={() => copy(row.username)}><Icon name="copy" />{t.result.copy}</button>
        <p className="msg warn small">{t.manual.warning}</p>
        <h3>{t.manual.ask}</h3>
        {error && <p className="msg err" role="alert">{error}</p>}
        <div className="row">
          <button type="button" className="btn" disabled={busy} onClick={() => save("available")}>{t.manual.available}</button>
          <button type="button" className="btn" disabled={busy} onClick={() => save("taken")}>{t.manual.taken}</button>
          <button type="button" className="linkbtn" style={{ minHeight: 44 }} onClick={() => ref.current?.close()}>{t.common.close}</button>
        </div>
      </div>
    </dialog>
  );
}
