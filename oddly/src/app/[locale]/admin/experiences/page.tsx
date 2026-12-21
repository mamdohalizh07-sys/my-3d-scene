import Link from "next/link";
import { adminUi } from "@/lib/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { categories } from "@/lib/categories";
import type { Experience } from "@/lib/data";
import { query } from "@/lib/db";
import { field, type Locale } from "@/lib/i18n";

export default async function AdminExperiences({ params }: PageProps<"/[locale]/admin/experiences">) {
  const locale = (await params).locale as Locale;
  await requireAdmin(locale);
  const a = adminUi(locale);
  const rows = await query<Experience>("select * from oddly.experiences order by status = 'archived', sort, created_at");
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl">{a("experiences")}</h1>
        <Link className="btn btn-main" href={`/${locale}/admin/experiences/new`}>{a("newExperience")}</Link>
      </div>
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {rows.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
            <div>
              <p className="font-display font-semibold">{field(e, "title", locale)}</p>
              <p className="text-sm text-mute"><bdi>{categories[e.category].name}</bdi>{locale === "ar" ? "، " : ", "}{a(e.access)}{locale === "ar" ? "، " : ", "}<span className={e.status === "published" ? "text-good" : ""}>{a(e.status)}</span></p>
            </div>
            <div className="flex gap-2">
              <Link className="btn btn-line btn-small" href={`/${locale}/experiences/${e.slug}`}>{a("preview")}</Link>
              <Link className="btn btn-line btn-small" href={`/${locale}/admin/experiences/${e.id}`}>{a("edit")}</Link>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
