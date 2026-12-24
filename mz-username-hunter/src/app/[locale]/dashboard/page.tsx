import Link from "next/link";
import { ActivityList, type Activity } from "@/components/activity";
import { DailyChart } from "@/components/chart";
import { fill, num } from "@/lib/i18n";
import { must } from "@/lib/server/api";
import { pageLocale, requireUser, title, type LocaleParams } from "@/lib/server/page";
import { getUsage } from "@/lib/server/usage";

export const generateMetadata = title((t) => t.dashboard.title);
const TILES = ["generated", "checked", "available", "unconfirmed", "taken", "searches"] as const;

export default async function Page({ params }: LocaleParams) {
  const { t, locale } = await pageLocale(params);
  const { db, user } = await requireUser(locale);
  const d = t.dashboard;
  const [statsR, usage, recentR] = await Promise.all([
    db.rpc("my_stats"), getUsage(db, user.id),
    db.from("activity_log").select("id, action, meta, created_at").order("id", { ascending: false }).limit(6),
  ]);
  const stats = must(statsR) as Record<string, number>;
  const recent = must(recentR) as Activity[];
  const { plan, today } = usage;
  const meters = [
    [d.gen, today.generated, plan.daily_generate_limit], [d.check, today.checked, plan.daily_check_limit],
  ] as const;
  return (
    <div className="stack-lg">
      <div className="row between">
        <h1>{user.displayName ? fill(d.hello, { name: user.displayName }) : d.title}</h1>
        <div className="row">
          <a className="btn sm" href={`/api/export?format=csv&lang=${locale}`} download>{t.library.exportCsv}</a>
          <a className="btn sm" href={`/api/export?format=xlsx&lang=${locale}`} download>{t.library.exportXlsx}</a>
        </div>
      </div>
      <dl className="tiles">
        {TILES.map((k) => <div key={k}><dt>{d.tiles[k]}</dt><dd><span className="num" data-stat={k}>{num(stats[k])}</span></dd></div>)}
      </dl>
      <section className="panel stack">
        <div className="row between"><h2>{d.today}</h2><Link href={`/${locale}/pricing`}>{fill(d.plan, { name: locale === "ar" ? plan.name_ar : plan.name_en })}</Link></div>
        <div className="two">
          {meters.map(([label, used, limit]) => (
            <div key={label} className="stack" style={{ gap: ".4rem" }}>
              <div className="row between"><span>{label}</span><span className="num">{num(used)} / {num(limit)}</span></div>
              <div className="meter" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used}><i style={{ width: `${limit ? Math.min(100, (used / limit) * 100) : 0}%` }} /></div>
            </div>
          ))}
        </div>
        <p className="small muted">{d.resets}</p>
      </section>
      <div className="two">
        <DailyChart title={d.chartGenerated} data={usage.daily.map((x) => ({ day: x.day, value: x.generated }))} />
        <DailyChart title={d.chartChecked} data={usage.daily.map((x) => ({ day: x.day, value: x.checked }))} />
      </div>
      <section className="panel stack">
        <div className="row between"><h2>{d.recent}</h2><Link href={`/${locale}/history?tab=log`}>{d.seeAll}</Link></div>
        {recent.length ? <ActivityList t={t} items={recent} /> : <p className="muted">{t.history.emptyLog}</p>}
      </section>
    </div>
  );
}
