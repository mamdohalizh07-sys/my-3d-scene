import Link from "next/link";
import { ActivityList, type Activity } from "@/components/activity";
import { ConfirmDelete } from "@/components/forms";
import { Time } from "@/components/i18n";
import { Pager } from "@/components/pager";
import { fill } from "@/lib/i18n";
import type { Style } from "@/lib/generator";
import { RULES, type Platform } from "@/lib/platforms";
import { must } from "@/lib/server/api";
import { pageLocale, requireUser, title, type LocaleParams } from "@/lib/server/page";

export const generateMetadata = title((t) => t.history.title);
const SIZE = 25;

export default async function Page({ params, searchParams }: LocaleParams & { searchParams: Promise<{ tab?: string; page?: string }> }) {
  const { t, locale } = await pageLocale(params);
  const { db } = await requireUser(locale);
  const sp = await searchParams;
  const log = sp.tab === "log";
  const page = Math.min(10000, Math.max(1, Math.floor(Number(sp.page)) || 1));
  const from = (page - 1) * SIZE;
  const h = t.history;
  const base = `/${locale}/history`;
  const r = log
    ? await db.from("activity_log").select("id, action, meta, created_at", { count: "exact" }).order("id", { ascending: false }).range(from, from + SIZE - 1)
    : await db.from("searches").select("id, platform, length, style, requested, generated, created_at", { count: "exact" }).order("created_at", { ascending: false }).range(from, from + SIZE - 1);
  const rows = r.error?.code === "PGRST103" ? [] : must(r as { data: unknown[]; error: unknown });
  const searches = rows as { id: string; platform: Platform; length: 3 | 4 | 5 | 6; style: Style; requested: number; generated: number; created_at: string }[];
  return (
    <div className="stack-lg">
      <h1>{h.title}</h1>
      <nav className="tabs" aria-label={h.title}>
        <Link href={base} aria-current={log ? undefined : "page"}>{h.searches}</Link>
        <Link href={`${base}?tab=log`} aria-current={log ? "page" : undefined}>{h.log}</Link>
      </nav>
      {rows.length === 0 ? (
        <div className="panel empty"><p>{log ? h.emptyLog : h.emptySearches}</p><Link className="btn" href={`/${locale}/hunt`}>{t.library.emptyCta}</Link></div>
      ) : log ? <div className="panel"><ActivityList t={t} items={rows as Activity[]} /></div> : (
        <div className="panel"><ul className="list">
          {searches.map((s) => (
            <li key={s.id} className="row between">
              <div>
                <div>{RULES[s.platform].label} · {t.hunt.lengths[s.length]} · {t.hunt.styles[s.style]}</div>
                <div className="small muted">{fill(h.generated, { n: s.generated, total: s.requested })} · <Time iso={s.created_at} /></div>
              </div>
              <div className="row">
                <Link className="btn sm" href={`/${locale}/library?search=${s.id}`}>{h.view}</Link>
                <ConfirmDelete path={`/api/searches/${s.id}`} label={t.common.delete} question={h.confirmDelete} done={h.deleted} />
              </div>
            </li>
          ))}
        </ul></div>
      )}
      <Pager t={t} page={page} total={r.count ?? 0} size={SIZE} href={(n) => `${base}?${log ? "tab=log&" : ""}page=${n}`} />
    </div>
  );
}
