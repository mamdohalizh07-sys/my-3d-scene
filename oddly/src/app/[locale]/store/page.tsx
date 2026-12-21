import type { Metadata } from "next";
import Link from "next/link";
import { BuyButtons } from "@/components/BuyButtons";
import { Footer } from "@/components/Footer";
import { Glyph, hues } from "@/components/Glyph";
import { PageHead } from "@/components/ui";
import { currentUser } from "@/lib/auth";
import { listEntitlements, listPending, listProducts } from "@/lib/data";
import { field, money, num, type Locale } from "@/lib/i18n";
import { ui } from "@/lib/ui";

export async function generateMetadata({ params }: PageProps<"/[locale]/store">): Promise<Metadata> {
  return { title: ui((await params).locale as Locale)("store.title") };
}

export default async function Store({ params }: PageProps<"/[locale]/store">) {
  const locale = (await params).locale as Locale;
  const t = ui(locale);
  const user = await currentUser();
  const [all, owned, pending] = await Promise.all([
    listProducts(),
    user ? listEntitlements(user.id) : new Set<string>(),
    user ? listPending(user.id) : new Set<string>(),
  ]);
  const products = all.filter((p) => p.kind === "experience");

  return (
    <>
      <div className="wrap">
        <PageHead title={t("store.title")} lead={t("store.lead")}>
          {user && <p className="nums mt-5 text-lg">{t("store.balance")}: <strong className="text-violet-soft">{num(user.balance, locale)}</strong> {t("nav.points")}</p>}
        </PageHead>
        <p className="mb-12 max-w-3xl border-s-2 border-blue ps-4 text-mute">{t("store.noGateway")}</p>
        {products.length === 0 && <p className="text-lg text-mute">{t("store.empty")}</p>}
        <ul className="grid gap-6">
          {products.map((p) => {
            const mine = owned.has(p.experience_id!);
            return (
              <li key={p.id} id={p.experience_slug ?? undefined} className="panel grid scroll-mt-28 overflow-hidden target:border-violet-soft md:grid-cols-[15rem_1fr_17rem]">
                <div className="grid place-items-center p-5" style={{ background: `radial-gradient(80% 80% at 50% 100%, ${hues[p.category!]}40, transparent)` }}>
                  <Glyph id={p.category!} className="h-40" />
                </div>
                <div className="p-6">
                  <h2 className="text-2xl">{field(p, "title", locale)}</h2>
                  <p className="mt-2 text-mute">{field(p, "description", locale)}</p>
                  <p className="nums mt-5 font-display text-2xl font-bold">{money(p.price_minor, p.currency, locale)}{p.points_price && <span className="ms-3 font-sans text-base font-normal text-mute">{t("store.or")} {num(p.points_price, locale)} {t("nav.points")}</span>}</p>
                  <Link className="link mt-3 inline-block" href={`/${locale}/experiences/${p.experience_slug}`}>{t("store.play")}</Link>
                </div>
                <div className="flex flex-col justify-center p-6 pt-0 md:pt-6">
                  {mine || user?.member_until ? (
                    <p className="text-good md:text-center">{t(mine ? "store.owned" : "store.member")}</p>
                  ) : (
                    <BuyButtons product={p.id} points={p.points_price} balance={user?.balance ?? 0} pending={pending.has(p.id)} signedIn={Boolean(user)} />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <Link href={`/${locale}/membership`} className="link mt-10 inline-block text-lg">{t("plus.title")}</Link>
      </div>
      <Footer locale={locale} />
    </>
  );
}
