"use client";
import { useEffect, useRef, useState } from "react";
import type { GenerateParams } from "@/lib/generator";
import { num } from "@/lib/i18n";
import type { ResultRow } from "@/lib/types";
import { call, fill, RequestError, useErrorText, useUi } from "./i18n";
import { NameList, runChecks, useAutoStart } from "./names";

export interface GenerateReply { searchId: string; results: ResultRow[]; exhausted: boolean; limitedByQuota: boolean; remaining: number }

/** Small draws: little is left unchecked when the target is reached. */
const DRAW = 20;
/** One hunt never runs forever; everyone shares the site's checking pace. */
const MAX_CHECKED = 1000;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Generates and checks until enough names without an account are found. */
export function AutoHunt({ params, target, maxBatch, onLeft, onRunning }: {
  params: GenerateParams; target: number; maxBatch: number;
  onLeft: (left: { gen?: number; check?: number }) => void; onRunning: (on: boolean) => void;
}) {
  const { t } = useUi();
  const h = t.autoHunt;
  const errorText = useErrorText();
  const [found, setFound] = useState<ResultRow[]>([]);
  const [checked, setChecked] = useState(0);
  const [running, setRunning] = useState(true);
  const [waiting, setWaiting] = useState(false);
  const [end, setEnd] = useState("");
  const stop = useRef(false);
  const gone = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);
  const halted = () => stop.current || gone.current;

  /** A phone that slept or lost signal drops a request: try again before giving up. */
  async function steady<T>(ask: () => Promise<T>): Promise<T> {
    for (let i = 0; ; i++) {
      try {
        return await ask();
      } catch (e) {
        if (!(e instanceof RequestError) || e.code !== "offline" || i >= 3 || halted()) throw e;
        await pause(2000);
      }
    }
  }

  async function hunt() {
    const hits = new Map<string, ResultRow>();
    const seen = new Set<string>();
    let ending = "";
    setRunning(true);
    onRunning(true);
    // Keeps the phone's screen on; a locked phone would freeze the hunt.
    let lock: WakeLockSentinel | undefined;
    const keepAwake = async () => {
      if (document.visibilityState === "visible" && !halted()) lock = await navigator.wakeLock?.request("screen").catch(() => undefined);
    };
    document.addEventListener("visibilitychange", keepAwake);
    await keepAwake();
    try {
      while (!halted() && hits.size < target && seen.size < MAX_CHECKED) {
        const drawn = await steady(() => call<GenerateReply>("/api/generate", "POST", { ...params, count: Math.min(DRAW, maxBatch) }));
        onLeft({ gen: drawn.remaining });
        const problem = await runChecks(drawn.results.map((r) => r.id), {
          ask: steady,
          halted: () => halted() || hits.size >= target,
          onWait: setWaiting,
          onReply: (reply) => {
            for (const { row } of reply.results) {
              if (!row.last_checked_at) continue;
              seen.add(row.id);
              if (row.status === "unconfirmed") hits.set(row.id, row);
            }
            setChecked(seen.size);
            setFound([...hits.values()]);
            if (reply.remaining !== null) onLeft({ check: reply.remaining });
          },
        });
        if (problem) { ending = t.reason[problem]; break; }
        if (drawn.exhausted && !drawn.limitedByQuota) { ending = t.hunt.exhausted; break; }
      }
      if (hits.size >= target) ending = fill(h.reached, { n: num(hits.size), checked: num(seen.size) });
      else if (!ending) ending = stop.current ? h.stopped : fill(h.capped, { n: num(MAX_CHECKED) });
    } catch (e) {
      ending = errorText(e);
    } finally {
      document.removeEventListener("visibilitychange", keepAwake);
      lock?.release().catch(() => {});
    }
    onRunning(false);
    if (gone.current) return;
    setEnd(ending);
    setRunning(false);
  }
  useAutoStart(true, hunt);

  return (
    <div className="stack" data-hunt={running ? "running" : "done"}>
      <div className="panel stack">
        <div className="row between">
          <strong>{fill(h.progress, { found: num(found.length), target: num(target) })}</strong>
          <span className="small muted">{fill(h.checked, { n: num(checked) })}</span>
        </div>
        <progress max={target} value={Math.min(found.length, target)} aria-label={h.mode} />
        {running ? (
          <div className="row between">
            <span className="row small"><span className="spin" aria-hidden="true" />{waiting ? t.result.pacing : h.running}</span>
            <button type="button" className="btn sm" onClick={() => { stop.current = true; }}>{t.result.stop}</button>
          </div>
        ) : <p className="msg small" role="status">{end}</p>}
        <p className="small muted">{running ? h.keepOpen : h.saved}</p>
      </div>
      {found.length > 0 && <NameList live initial={found} onQuota={(check) => onLeft({ check })} />}
    </div>
  );
}
