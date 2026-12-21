import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Glyph, hues } from "@/components/Glyph";
import { LazyHero } from "@/components/three/lazy";
import { ExperienceCard } from "@/components/ui";
import { categories, categoryIds } from "@/lib/categories";
import { currentUser } from "@/lib/auth";
import { listExperiences } from "@/lib/data";
import { field, num, type Locale } from "@/lib/i18n";
import { ui } from "@/lib/ui";

export default async function Home({ params }: PageProps<"/[locale]">) {
  const locale = (await params).locale as Locale;
  const t = ui(locale);
  const [user, experiences] = await Promise.all([currentUser(), listExperiences()]);
  const [featured, ...rest] = experiences;

  return (
    <>
      <section className="relative flex min-h-[100svh] items-end overflow-hidden">
        <LazyHero />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-void via-void/70 to-transparent md:h-1/3 md:via-void/30" />
        <div className="wrap arrive relative pb-14 sm:pb-20">
          <h1 className="max-w-[11ch] text-6xl font-extrabold sm:text-7xl lg:text-8xl">{t("home.title")}</h1>
          <p className="mt-5 max-w-xl text-lg text-ink/85">{t("home.lead")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {featured && <Link href={`/${locale}/experiences/${featured.slug}`} className="btn btn-main">{featured.slug === "is-your-memory-lying" ? t("home.start") : t("exp.start")}</Link>}
            <Link href={`/${locale}/experiences`} className="btn btn-line">{t("home.browse")}</Link>
          </div>
        </div>
      </section>

      <section className="pt-24">
        <div className="wrap">
          <h2 className="text-3xl sm:text-4xl">{t("home.doors")}</h2>
          <p className="mt-2 text-lg text-mute">{t("home.doorsLead")}</p>
        </div>
        <div className="doors mt-10 border-y border-line bg-line">
          {categoryIds.map((id) => (
            <Link key={id} href={`/${locale}/experiences?section=${id}`} className="door flex items-center" style={{ "--hue": hues[id] } as React.CSSProperties}>
              <Glyph id={id} className="glyph absolute end-2 top-1/2 h-40 -translate-y-1/2 md:end-auto md:start-1/2 md:top-10 md:h-56 md:translate-y-0 ltr:md:-translate-x-1/2 rtl:md:translate-x-1/2" />
              <div className="relative z-10 max-w-[65%] p-6 md:absolute md:bottom-0 md:max-w-none">
                <h3 className="text-xl font-extrabold tracking-wider" dir="ltr" style={{ textAlign: locale === "ar" ? "right" : "left" }}>{categories[id].name}</h3>
                <p className="mt-1 font-semibold">{categories[id].label[locale]}</p>
                <p className="mt-1 text-sm text-mute md:min-h-18">{categories[id].line[locale]}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {featured && (
        <section className="wrap grid items-center gap-10 pt-28 md:grid-cols-2 md:gap-16">
          <div className="relative grid place-items-center">
            <div className="absolute inset-0" style={{ background: `radial-gradient(50% 50% at 50% 50%, ${hues[featured.category]}33, transparent)` }} />
            <Glyph id={featured.category} className="w-full max-w-md" />
          </div>
          <div>
            <h2 className="text-3xl sm:text-5xl">{field(featured, "title", locale)}</h2>
            <p className="mt-5 text-lg text-mute">{field(featured, "description", locale)}</p>
            <p className="nums mt-5">
              {num(featured.minutes, locale)} {t("exp.minutes")}{locale === "ar" ? "، " : ", "}
              {t("exp.upTo")} {num(featured.max_points, locale)} {t("nav.points")}
            </p>
            <Link href={`/${locale}/experiences/${featured.slug}`} className="btn btn-main mt-7">{t("home.featured")}</Link>
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section className="wrap pt-28">
          <h2 className="text-3xl sm:text-4xl">{t("home.more")}</h2>
          <div className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {rest.slice(0, 6).map((e) => <ExperienceCard key={e.id} e={e} locale={locale} />)}
          </div>
        </section>
      )}

      {!user && (
        <section className="wrap pt-28">
          <div className="border-t border-line pt-12 md:flex md:items-end md:justify-between md:gap-12">
            <div>
              <h2 className="text-3xl sm:text-4xl">{t("home.progress")}</h2>
              <p className="mt-3 max-w-2xl text-lg text-mute">{t("home.progressLead")}</p>
            </div>
            <Link href={`/${locale}/register`} className="btn btn-main mt-7 shrink-0 md:mt-0">{t("home.join")}</Link>
          </div>
        </section>
      )}
      <Footer locale={locale} />
    </>
  );
}
