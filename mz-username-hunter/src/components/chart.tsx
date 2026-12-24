"use client";
import { useState } from "react";
import { intlLocale, num } from "@/lib/i18n";
import { useUi } from "./i18n";

/** One series, one axis. Values are also available as a table. */
export function DailyChart({ title, data }: { title: string; data: { day: string; value: number }[] }) {
  const { t, locale } = useUi();
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...data.map((d) => d.value), 0);
  const day = (iso: string) => new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso));
  const d = active === null ? null : data[active];
  return (
    <section className="panel chart">
      <h3>{title}</h3>
      {max === 0 ? <p className="muted">{t.dashboard.chartEmpty}</p> : (
        <>
          <p className="readout" aria-live="polite">{d ? <><b className="num">{num(d.value)}</b> {day(d.day)}</> : <><b className="num">{num(data.reduce((s, x) => s + x.value, 0))}</b></>}</p>
          <div className="bars" onPointerLeave={() => setActive(null)}>
            {data.map((x, i) => (
              <button key={x.day} type="button" aria-label={`${day(x.day)}: ${num(x.value)}`} onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
                <i style={{ height: x.value ? `max(3px, ${(x.value / max) * 100}%)` : 0 }} />
              </button>
            ))}
          </div>
          <div className="axis" aria-hidden="true"><span>{day(data[0].day)}</span><span>{day(data[data.length - 1].day)}</span></div>
          <details><summary className="small">{t.dashboard.chartTable}</summary>
            <div className="tablebox"><table>
              <thead><tr><th scope="col">{t.dashboard.day}</th><th scope="col">{t.dashboard.value}</th></tr></thead>
              <tbody>{data.map((x) => <tr key={x.day}><td>{day(x.day)}</td><td><span className="num">{num(x.value)}</span></td></tr>)}</tbody>
            </table></div>
          </details>
        </>
      )}
    </section>
  );
}
