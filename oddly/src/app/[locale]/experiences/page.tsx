import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { ExperienceCard, PageHead } from "@/components/ui";
import { categories, categoryIds, type CategoryId } from "@/lib/categories";
import { currentUser } from "@/lib/auth";
import { listEntitlements, listExperiences } from "@/lib/data";
import type { Locale } from "@/lib/i18n";
import { ui } from "@/lib/ui";

export async function generateMetadata({ params }: PageProps<"/[locale]/experiences">): Promise<Metadata> {
  return { title: ui((await params).locale as Locale)("nav.experiences") };
}

export default async function Experiences({ params, searchParams }: PageProps<"/[locale]/experiences">) {
  const locale = (await params).locale as Locale;
  const t = ui(locale);
  const { section } = await searchParams;
  const active = categoryIds.find((id) => id === section) as CategoryId | undefined;
  const user = await currentUser();
  const [all, owned] = await Promise.all([listExperiences(), user ? listEntitlements(user.id) : new Set<string>()]);
  const shown = active ? all.filter((e) => e.category === active) : all;
  const tab = "inline-flex min-h-11 shrink-0 items-center rounded-md border border-line px-4 text-sm font-semibold text-mute hover:text-ink aria-[current]:border-violet-soft aria-[current]:bg-raised aria-[current]:text-ink";

  return (
    <>
      <div className="wrap">
        <PageHead title={active ? <bdi dir="ltr">{categories[active].name}</bdi> : t("list.title")} lead={active ? categories[active].line[locale] : t("home.lead")} />
        <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
          <Link href={`/${locale}/experiences`} aria-current={active ? undefined : "page"} className={tab}>{t("list.all")}</Link>
          {categoryIds.map((id) => (
            <Link key={id} href={`/${locale}/experiences?section=${id}`} aria-current={id === active ? "page" : undefined} className={tab}>
              {categories[id].label[locale]}
            </Link>
          ))}
        </nav>
        {shown.length ? (
          <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((e) => <ExperienceCard key={e.id} e={e} locale={locale} open={Boolean(user && (owned.has(e.id) || user.member_until || user.role === "admin"))} />)}
          </div>
        ) : (
          <div className="mt-16">
            <p className="text-lg text-mute">{t("list.empty")}</p>
            <Link href={`/${locale}/experiences`} className="btn btn-line mt-5">{t("list.showAll")}</Link>
          </div>
        )}
      </div>
      <Footer locale={locale} />
    </>
  );
}
