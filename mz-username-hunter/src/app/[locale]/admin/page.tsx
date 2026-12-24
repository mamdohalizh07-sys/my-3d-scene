import { DailyChart } from "@/components/chart";
import { Time } from "@/components/i18n";
import { num, type Dict } from "@/lib/i18n";
import type { CheckMethod, NameStatus, Platform } from "@/lib/platforms";
import { PLATFORMS, RULES } from "@/lib/platforms";
import { must } from "@/lib/server/api";
import { offeredPlatforms } from "@/lib/server/platforms";
import { pageLocale, requireAdmin, title, type LocaleParams } from "@/lib/server/page";
import type { Plan } from "@/lib/server/session";
import { supabaseAdmin } from "@/lib/supabase/server";

export const generateMetadata = title((t) => t.admin.title);

export default async function Page({ params }: LocaleParams) {
  const { t, locale } = await pageLocale(params);
  await requireAdmin(locale); // layouts alone do not protect a page
  const db = supabaseAdmin();
  const [s, plansR, stateR, setR] = await Promise.all([
    db.rpc("admin_stats"), db.from("plans").select("*").order("sort_order"),
    db.from("provider_state").select("platform, paused_until"), db.from("app_settings").select("tiktok_check_enabled, youtube_check_enabled").single(),
  ]);
  const stats = must(s) as Record<string, number> & { plans: Record<string, number>; checks_24h: Record<string, number>; daily: { day: string; generated: number; checked: number }[] };
  const plans = must(plansR) as Plan[];
  const states = must(stateR) as { platform: Platform; paused_until: string | null }[];
  const settings = must(setR) as Record<string, boolean>;
  const provider = (p: Platform) => {
    if (!RULES[p].autoCheck) return a.manualOnly;
    if (!offeredPlatforms().includes(p)) return a.noKey;
    if (!settings[`${p}_check_enabled`]) return a.providerOff;
    const paused = states.find((s) => s.platform === p)?.paused_until;
    return paused && new Date(paused) > new Date() ? <>{a.providerPaused} <Time iso={paused} /></> : a.providerOk;
  };
  const a = t.admin;
  const checks = Object.entries(stats.checks_24h);
  return (
    <div className="stack-lg">
      <dl className="tiles four">
        {(Object.keys(a.tiles) as (keyof Dict["admin"]["tiles"])[]).map((k) => <div key={k}><dt>{a.tiles[k]}</dt><dd><span className="num" data-stat={k}>{num(stats[k])}</span></dd></div>)}
      </dl>
      <div className="two">
        <DailyChart title={a.chartGenerated} data={stats.daily.map((x) => ({ day: x.day, value: x.generated }))} />
        <DailyChart title={a.chartChecked} data={stats.daily.map((x) => ({ day: x.day, value: x.checked }))} />
      </div>
      <div className="two">
        <section className="panel stack"><h2>{a.checks24}</h2>
          {checks.length === 0 ? <p className="muted">{a.noChecks}</p> : (
            <div className="tablebox"><table><tbody>{checks.map(([k, n]) => {
              const [p, m, st] = k.split(":") as [Platform, CheckMethod, NameStatus];
              return <tr key={k}><td>{RULES[p].label}</td><td>{t.method[m]}</td><td>{t.status[st]}</td><td><span className="num">{num(n)}</span></td></tr>;
            })}</tbody></table></div>
          )}
        </section>
        <div className="stack">
          <section className="panel stack"><h2>{a.planSplit}</h2>
            <div className="tablebox"><table><tbody>{plans.map((p) => <tr key={p.id}><td>{locale === "ar" ? p.name_ar : p.name_en}</td><td><span className="num">{num(stats.plans[p.id] ?? 0)}</span></td></tr>)}</tbody></table></div>
          </section>
          <section className="panel stack"><h2>{a.provider}</h2>
            {PLATFORMS.map((p) => <p key={p}>{RULES[p].label}: {provider(p)}</p>)}
          </section>
        </div>
      </div>
    </div>
  );
}
