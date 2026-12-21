import Link from "next/link";
import { adminUi } from "@/lib/admin-ui";
import { requireAdmin } from "@/lib/auth";
import type { Product } from "@/lib/data";
import { query } from "@/lib/db";
import { field, money, num, type Locale } from "@/lib/i18n";

export default async function AdminProducts({ params }: PageProps<"/[locale]/admin/products">) {
  const locale = (await params).locale as Locale;
  await requireAdmin(locale);
  const a = adminUi(locale);
  const rows = await query<Product>("select * from oddly.products order by active desc, sort, created_at");
  const comma = locale === "ar" ? "، " : ", ";
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl">{a("products")}</h1>
        <Link className="btn btn-main" href={`/${locale}/admin/products/new`}>{a("newProduct")}</Link>
      </div>
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {rows.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
            <div>
              <p className="font-display font-semibold">{field(p, "title", locale)}</p>
              <p className="nums text-sm text-mute">
                {a(p.kind === "membership" ? "kindMembership" : "kindExperience")}{comma}{money(p.price_minor, p.currency, locale)}
                {p.points_price && <>{comma}{num(p.points_price, locale)} {a("points")}</>}{comma}<span className={p.active ? "text-good" : ""}>{a(p.active ? "active" : "hidden")}</span>
              </p>
            </div>
            <Link className="btn btn-line btn-small" href={`/${locale}/admin/products/${p.id}`}>{a("edit")}</Link>
          </li>
        ))}
      </ul>
    </>
  );
}
