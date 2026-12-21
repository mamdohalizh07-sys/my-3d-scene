import type { Metadata } from "next";
import { BuyButtons } from "@/components/BuyButtons";
import { Footer } from "@/components/Footer";
import { PageHead } from "@/components/ui";
import { currentUser } from "@/lib/auth";
import { listPending, listProducts } from "@/lib/data";
import { date, field, money, num, type Locale } from "@/lib/i18n";
import { ui, type UiKey } from "@/lib/ui";

export async function generateMetadata({ params }: PageProps<"/[locale]/membership">): Promise<Metadata> {
  return { title: ui((await params).locale as Locale)("plus.title") };
}

export default async function Membership({ params }: PageProps<"/[locale]/membership">) {
  const locale = (await params).locale as Locale;
  const t = ui(locale);
  const user = await currentUser();
  const [all, pending] = await Promise.all([listProducts(), user ? listPending(user.id) : new Set<string>()]);
  const plans = all.filter((p) => p.kind === "membership");
  const list = (keys: UiKey[]) => (
    <ul className="mt-4 grid gap-2.5">
      {keys.map((k) => (
        <li key={k} className="flex gap-3">
          <svg viewBox="0 0 20 20" className="mt-1.5 size-4 shrink-0 text-violet-soft" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M4 10.5l4 4 8-9" /></svg>
          {t(k)}
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <div className="wrap">
        <PageHead title={<bdi>{t("plus.title")}</bdi>} lead={t("plus.lead")}>
          {user && (
            <p className="mt-5 text-lg">
              {user.member_until ? <><span className="text-good">{t("plus.active")} {date(user.member_until, locale)}.</span> <span className="text-mute">{t("plus.extend")}</span></> : t("plus.none")}
            </p>
          )}
        </PageHead>
        <div className="grid gap-12 lg:grid-cols-[1fr_1.7fr] lg:gap-16">
          <div className="grid content-start gap-10 sm:grid-cols-2 lg:grid-cols-1">
            <section><h2 className="text-xl">{t("plus.free")}</h2>{list(["plus.f1", "plus.f2", "plus.f3"])}</section>
            <section><h2 className="text-xl"><bdi>ODDLY+</bdi></h2>{list(["plus.p1", "plus.p2", "plus.p3"])}</section>
          </div>
          <div>
            {plans.length === 0 && <p className="text-lg text-mute">{t("store.empty")}</p>}
            <div className="grid gap-5 sm:grid-cols-2">
              {plans.map((p) => (
                <section key={p.id} className="panel flex flex-col p-6">
                  <h2 className="text-xl">{field(p, "title", locale)}</h2>
                  <p className="nums mt-4 font-display text-4xl font-bold">{money(p.price_minor, p.currency, locale)}{p.points_price && <span className="ms-3 font-sans text-base font-normal text-mute">{t("store.or")} {num(p.points_price, locale)} {t("nav.points")}</span>}</p>
                  <p className="mb-6 mt-3 text-mute">{field(p, "description", locale)}</p>
                  <div className="mt-auto"><BuyButtons product={p.id} points={p.points_price} balance={user?.balance ?? 0} pending={pending.has(p.id)} signedIn={Boolean(user)} /></div>
                </section>
              ))}
            </div>
            <p className="mt-6 border-s-2 border-blue ps-4 text-sm text-mute">{t("store.noGateway")}</p>
          </div>
        </div>
      </div>
      <Footer locale={locale} />
    </>
  );
}
