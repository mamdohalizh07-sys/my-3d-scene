import Link from "next/link";
import { fill, num, type Dict, type Locale } from "@/lib/i18n";
import { PLATFORMS, RULES } from "@/lib/platforms";
import { filterSchema, listResults, PAGE_SIZE } from "@/lib/server/library";
import { requireUser } from "@/lib/server/page";
import { NameList } from "./names";
import { Pager } from "./pager";

const STATUSES = ["available_confirmed", "taken", "unconfirmed", "invalid", "unchecked"] as const;

export async function Library({ t, locale, query, favorites }: {
  t: Dict; locale: Locale; query: Record<string, string | string[] | undefined>; favorites?: boolean;
}) {
  const { db } = await requireUser(locale);
  const f = filterSchema.parse(query);
  const from = (f.page - 1) * PAGE_SIZE;
  const { rows, total } = await listResults(db, f, { from, to: from + PAGE_SIZE - 1, favorites });
  const l = t.library;
  const base = `/${locale}/${favorites ? "favorites" : "library"}`;
  const active: [string, string][] = Object.entries({ ...f, page: undefined, sort: f.sort === "new" ? undefined : f.sort })
    .flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)] as [string, string]]));
  const filtered = active.some(([k]) => k !== "sort");
  const exportHref = (format: string) =>
    `/api/export?${new URLSearchParams([...active, ["format", format], ["lang", locale], ...(favorites ? [["favorites", "1"]] : [])])}`;

  return (
    <div className="stack-lg">
      <div className="row between">
        <div><h1>{favorites ? l.favTitle : l.title}</h1><p className="muted">{favorites ? l.favLead : l.lead}</p></div>
        {total > 0 && (
          <div className="row">
            <a className="btn sm" href={exportHref("csv")} download>{l.exportCsv}</a>
            <a className="btn sm" href={exportHref("xlsx")} download>{l.exportXlsx}</a>
          </div>
        )}
      </div>
      {(total > 0 || filtered) && (
        <form className="filters" action={base} key={active.join()}>
          {f.search && <input type="hidden" name="search" value={f.search} />}
          <div className="field wide"><label htmlFor="q">{l.q}</label><input id="q" name="q" className="input code" defaultValue={f.q} maxLength={30} pattern="[a-z0-9._\-]*" autoCapitalize="none" autoComplete="off" /></div>
          <div className="field"><label htmlFor="platform">{l.platform}</label>
            <select id="platform" name="platform" className="input" defaultValue={f.platform ?? ""}><option value="">{t.common.all}</option>{PLATFORMS.map((p) => <option key={p} value={p}>{RULES[p].label}</option>)}</select></div>
          <div className="field"><label htmlFor="status">{l.status}</label>
            <select id="status" name="status" className="input" defaultValue={f.status ?? ""}><option value="">{t.common.all}</option>{STATUSES.map((s) => <option key={s} value={s}>{t.status[s]}</option>)}</select></div>
          <div className="field"><label htmlFor="length">{l.length}</label>
            <select id="length" name="length" className="input" defaultValue={f.length ?? ""}><option value="">{t.common.all}</option>{([3, 4, 5, 6] as const).map((n) => <option key={n} value={n}>{t.hunt.lengths[n]}</option>)}</select></div>
          <div className="field"><label htmlFor="sort">{l.sort}</label>
            <select id="sort" name="sort" className="input" defaultValue={f.sort}><option value="new">{l.sortNew}</option><option value="score">{l.sortScore}</option></select></div>
          <div className="row wide"><button className="btn">{l.apply}</button>{active.length > 0 && <Link className="btn sm" href={base}>{l.clear}</Link>}</div>
        </form>
      )}
      {f.search && <p className="msg">{l.fromSearch}</p>}
      {rows.length > 0 ? (
        <>
          <p className="muted small">{fill(l.total, { n: num(total) })}</p>
          <NameList key={`${active.join()}-${f.page}`} initial={rows} dropUnfavorited={favorites} />
        </>
      ) : (
        <div className="panel empty">
          <p>{filtered ? l.emptyFilter : favorites ? l.emptyFav : l.empty}</p>
          <Link className="btn" href={filtered ? base : `/${locale}/${favorites ? "library" : "hunt"}`}>{filtered ? l.clear : favorites ? l.emptyFavCta : l.emptyCta}</Link>
        </div>
      )}
      <Pager t={t} page={f.page} total={total} size={PAGE_SIZE} href={(n) => `${base}?${new URLSearchParams([...active, ["page", String(n)]])}`} />
    </div>
  );
}
