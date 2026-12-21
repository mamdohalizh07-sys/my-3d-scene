import type { Metadata } from "next";
import Link from "next/link";
import { logout } from "@/app/actions";
import { PasswordForm } from "@/components/AuthForm";
import { Footer } from "@/components/Footer";
import { PageHead } from "@/components/ui";
import { achievements, LEVEL_SIZE, levelOf } from "@/lib/achievements";
import { requireUser } from "@/lib/auth";
import { listLedger, listOrders, listProgress, listUnlocked, listExperiences } from "@/lib/data";
import { date, field, money, num, type Locale } from "@/lib/i18n";
import { ui, type UiKey } from "@/lib/ui";

export async function generateMetadata({ params }: PageProps<"/[locale]/account">): Promise<Metadata> {
  return { title: ui((await params).locale as Locale)("nav.account") };
}

export default async function Account({ params }: PageProps<"/[locale]/account">) {
  const locale = (await params).locale as Locale;
  const t = ui(locale);
  const user = await requireUser(locale, `/${locale}/account`);
  const [progress, unlocked, orders, ledger, experiences] = await Promise.all([
    listProgress(user.id), listUnlocked(user.id), listOrders(user.id), listLedger(user.id), listExperiences(),
  ]);
  const { level, into } = levelOf(user.earned);
  const byId = new Map(experiences.map((e) => [e.id, e]));
  const visible = progress.filter((p) => byId.has(p.experience_id));

  return (
    <>
      <div className="wrap">
        <PageHead title={<>{t("acc.hello")} <bdi>{user.name}</bdi></>}>
          <div className="mt-8 grid gap-8 md:grid-cols-[1.6fr_1fr_1fr] md:items-end">
            <div>
              <div className="nums flex items-baseline justify-between gap-4">
                <span className="font-display text-xl font-semibold">{t("acc.level")} {num(level, locale)}</span>
                <span className="text-sm text-mute">{num(LEVEL_SIZE - into, locale)} {t("acc.toNext")}</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-violet-soft" style={{ width: `${(into / LEVEL_SIZE) * 100}%` }} /></div>
            </div>
            <p><span className="nums block font-display text-4xl font-bold" data-testid="balance">{num(user.balance, locale)}</span><span className="text-mute">{t("acc.balance")}</span></p>
            <p><span className="nums block font-display text-4xl font-bold">{num(visible.filter((p) => p.completed_at).length, locale)}</span><span className="text-mute">{t("acc.completed")}</span></p>
          </div>
          <p className="mt-7">
            {user.member_until ? <span className="text-good">{t("plus.active")} {date(user.member_until, locale)}</span> : <>{t("plus.none")} <Link className="link" href={`/${locale}/membership`}>{t("plus.title")}</Link></>}
          </p>
        </PageHead>

        <section>
          <h2 className="text-2xl">{t("acc.progress")}</h2>
          {visible.length === 0 ? (
            <div className="mt-4"><p className="text-mute">{t("acc.noProgress")}</p><Link className="btn btn-main mt-4" href={`/${locale}/experiences`}>{t("home.browse")}</Link></div>
          ) : (
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {visible.map((p) => {
                const e = byId.get(p.experience_id)!;
                return (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
                    <div>
                      <Link className="font-display font-semibold hover:text-violet-soft" href={`/${locale}/experiences/${e.slug}`}>{field(e, "title", locale)}</Link>
                      {p.state && <p className="nums text-sm text-mute">{t("acc.inProgress")} {num(p.state.stage + 1, locale)}</p>}
                    </div>
                    <div className="flex items-center gap-5">
                      {p.completed_at && <span className="nums text-mute">{t("exp.best")}: <strong className="text-ink">{num(p.best_score, locale)}</strong></span>}
                      <Link className="btn btn-line btn-small" href={`/${locale}/experiences/${e.slug}/play`}>{t(p.state ? "exp.resume" : "exp.replay")}</Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="mt-16">
          <h2 className="text-2xl">{t("acc.achievements")} <span className="nums text-mute">{num(unlocked.size, locale)} / {num(achievements.length, locale)}</span></h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {achievements.map((a) => {
              const at = unlocked.get(a.code);
              return (
                <li key={a.code} className={`rounded-panel border p-5 ${at ? "border-violet-soft bg-raised" : "border-dashed border-line"}`}>
                  <p className={`font-display font-semibold ${at ? "" : "text-mute"}`}>{a.name[locale]}</p>
                  <p className="mt-1 text-sm text-mute">{a.how[locale]}</p>
                  <p className={`nums mt-3 text-sm ${at ? "text-good" : "text-mute"}`}>{at ? date(at, locale) : <bdi>+{num(a.points, locale)}</bdi>}</p>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="mt-16 grid gap-12 lg:grid-cols-2">
          {ledger.length > 0 && (
            <section>
              <h2 className="text-2xl">{t("acc.ledger")}</h2>
              <ul className="nums mt-4 divide-y divide-line border-y border-line">
                {ledger.map((l) => (
                  <li key={l.id} className="flex justify-between gap-4 py-3">
                    <span>
                      {t(`reason.${l.reason}` as UiKey)}
                      <span className="text-mute"> {l.reason === "experience" ? byId.get(l.ref) && field(byId.get(l.ref)!, "title", locale) : l.reason === "achievement" ? achievements.find((a) => a.code === l.ref)?.name[locale] : ""}</span>
                    </span>
                    <bdi className={l.delta > 0 ? "text-good" : "text-bad"} dir="ltr">{l.delta > 0 ? "+" : "−"}{num(Math.abs(l.delta), locale)}</bdi>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {orders.length > 0 && (
            <section>
              <h2 className="text-2xl">{t("acc.orders")}</h2>
              <ul className="nums mt-4 divide-y divide-line border-y border-line">
                {orders.map((o) => (
                  <li key={o.id} className="flex justify-between gap-4 py-3">
                    <span><bdi>#{o.number}</bdi> {field(o, "title", locale)}<span className="block text-sm text-mute">{date(o.created_at, locale)}</span></span>
                    <span className="text-end">
                      {o.method === "points" ? `${num(o.points, locale)} ${t("nav.points")}` : money(o.amount_minor, o.currency, locale)}
                      <span className={`block text-sm ${o.status === "paid" ? "text-good" : "text-mute"}`}>{t(`order.${o.status}`)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section className="mt-16">
          <h2 className="mb-5 text-2xl">{t("acc.security")}</h2>
          <PasswordForm />
          <form action={logout} className="mt-10"><input type="hidden" name="locale" value={locale} /><button className="btn btn-line">{t("nav.logout")}</button></form>
        </section>
      </div>
      <Footer locale={locale} />
    </>
  );
}
