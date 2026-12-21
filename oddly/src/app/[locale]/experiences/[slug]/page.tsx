import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Glyph, hues } from "@/components/Glyph";
import { categories } from "@/lib/categories";
import { currentUser } from "@/lib/auth";
import { getExperience, getProgress, hasAccess } from "@/lib/data";
import { field, num, type Locale } from "@/lib/i18n";
import { ui } from "@/lib/ui";

type Props = PageProps<"/[locale]/experiences/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const e = await getExperience(slug, await currentUser());
  if (!e) return {};
  const title = field(e, "title", locale as Locale);
  const description = field(e, "tagline", locale as Locale);
  return { title, description, openGraph: { title, description } };
}

export default async function ExperiencePage({ params }: Props) {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const t = ui(locale);
  const user = await currentUser();
  const e = await getExperience(slug, user);
  if (!e) notFound();
  const [access, progress] = await Promise.all([hasAccess(user, e), user ? getProgress(user.id, e.id) : undefined]);

  return (
    <>
      <div className="relative overflow-hidden">
        <div className="absolute inset-0" style={{ background: `radial-gradient(60% 70% at 50% 0%, ${hues[e.category]}2e, transparent)` }} />
        <div className="wrap relative grid items-center gap-10 pb-10 pt-32 md:min-h-[85svh] md:grid-cols-[1.15fr_1fr] md:gap-16">
          <div className="arrive md:order-1">
            {e.status !== "published" && <p className="mb-4 text-sm text-violet-soft">{t("exp.draft")}</p>}
            <Link href={`/${locale}/experiences?section=${e.category}`} className="link text-sm">{categories[e.category].label[locale]}</Link>
            <h1 className="mt-3 text-4xl sm:text-6xl">{field(e, "title", locale)}</h1>
            <p className="mt-4 text-xl">{field(e, "tagline", locale)}</p>
            <p className="mt-5 max-w-xl text-mute">{field(e, "description", locale)}</p>
            <dl className="nums mt-7 flex flex-wrap gap-x-10 gap-y-3">
              <div><dt className="sr-only">{t("exp.minutes")}</dt><dd>{num(e.minutes, locale)} {t("exp.minutes")}</dd></div>
              <div><dd>{t("exp.upTo")} {num(e.max_points, locale)} {t("nav.points")}</dd></div>
              <div><dd className={e.access === "free" ? "text-good" : "text-violet-soft"}>{t(e.access === "free" ? "exp.free" : access ? "exp.owned" : "exp.premium")}</dd></div>
              {progress?.completed_at && <div><dd>{t("exp.best")}: {num(progress.best_score, locale)}</dd></div>}
            </dl>
            {access ? (
              <Link href={`/${locale}/experiences/${e.slug}/play`} className="btn btn-main mt-8">
                {t(progress?.state ? "exp.resume" : progress?.completed_at ? "exp.replay" : "exp.start")}
              </Link>
            ) : (
              <Link href={`/${locale}/store#${e.slug}`} className="btn btn-main mt-8">{t("exp.unlock")}</Link>
            )}
            {!user && e.access === "free" && <p className="mt-5 max-w-md text-sm text-mute">{t("exp.guest")}</p>}
            {e.category === "mind" && <p className="mt-3 max-w-md text-sm text-mute">{t("exp.disclaimer")}</p>}
          </div>
          <Glyph id={e.category} className="mx-auto w-4/5 max-w-md md:order-2 md:w-full" />
        </div>
      </div>
      <Footer locale={locale} />
    </>
  );
}
