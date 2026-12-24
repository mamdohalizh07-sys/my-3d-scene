"use client";
import Link from "next/link";
import { useEffect, useEffectEvent, useState } from "react";
import { num } from "@/lib/i18n";
import { HUNT_MAX_CHECKED, type HuntReply } from "@/lib/types";
import { call, fill, useErrorText, useUi } from "./i18n";
import { NameList } from "./names";

interface Poll { latest: HuntReply | null; left: { gen: number; check: number } }

/** Shows a hunt that runs on the server. Closing the page changes nothing about it. */
export function BackgroundHunt({ value, onChange, onLeft }: {
  value: HuntReply; onChange: (v: HuntReply | null) => void; onLeft: (left: { gen?: number; check?: number }) => void;
}) {
  const { t, locale, toast } = useUi();
  const h = t.autoHunt;
  const errorText = useErrorText();
  const [stopping, setStopping] = useState(false);
  const { hunt, rows } = value;
  const running = hunt.status === "running";

  const refresh = useEffectEvent(async () => {
    if (document.visibilityState !== "visible") return;
    try {
      const r = await call<Poll>("/api/hunts", "GET");
      onChange(r.latest);
      onLeft(r.left);
    } catch {
      // A missed look changes nothing: the next one is seconds away.
    }
  });
  useEffect(() => {
    if (!running) return;
    const look = () => refresh();
    const id = setInterval(look, 3000);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", look); };
  }, [running]);

  async function stop() {
    setStopping(true);
    try {
      onChange((await call<Pick<Poll, "latest">>("/api/hunts", "DELETE")).latest);
    } catch (e) {
      toast(errorText(e));
    }
    setStopping(false);
  }

  const known: Record<string, string> = {
    ...t.errors, stopped: h.stopped, expired: h.expired, exhausted: t.hunt.exhausted, capped: fill(h.capped, { n: num(HUNT_MAX_CHECKED) }),
    reached: fill(h.reached, { n: num(hunt.found), checked: num(hunt.checked) }),
  };
  const waiting = !hunt.waiting ? h.running : hunt.waiting === "busy" ? t.result.pacing : (t.reason as Record<string, string>)[hunt.waiting] ?? h.running;
  return (
    <div className="stack" data-hunt={hunt.status}>
      <div className="panel stack">
        <div className="row between">
          <strong>{fill(h.progress, { found: num(hunt.found), target: num(hunt.target) })}</strong>
          <span className="small muted">{fill(h.checked, { n: num(hunt.checked) })}</span>
        </div>
        <progress max={hunt.target} value={Math.min(hunt.found, hunt.target)} aria-label={h.mode} />
        {running ? (
          <div className="row between">
            <span className="row small"><span className="spin" aria-hidden="true" />{waiting}</span>
            <button type="button" className="btn sm" disabled={stopping} onClick={stop}>{t.result.stop}</button>
          </div>
        ) : <p className="msg small" role="status">{known[hunt.ending ?? ""] ?? t.errors.server_error}</p>}
        <p className="small muted">{running ? h.canClose : <Link href={`/${locale}/library?search=${hunt.search_id}`}>{h.all}</Link>}</p>
      </div>
      {rows.length > 0 && <NameList key={hunt.id} live initial={rows} onQuota={(check) => onLeft({ check })} />}
    </div>
  );
}
