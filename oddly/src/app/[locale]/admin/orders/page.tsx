import { OrderButtons } from "@/components/admin/forms";
import { adminUi } from "@/lib/admin-ui";
import { requireAdmin } from "@/lib/auth";
import type { Order } from "@/lib/data";
import { query } from "@/lib/db";
import { date, field, money, num, type Locale } from "@/lib/i18n";
import { ui } from "@/lib/ui";

export default async function AdminOrders({ params }: PageProps<"/[locale]/admin/orders">) {
  const locale = (await params).locale as Locale;
  await requireAdmin(locale);
  const a = adminUi(locale);
  const t = ui(locale);
  const rows = await query<Order & { email: string; name: string }>(
    `select o.*, p.title_ar, p.title_en, u.email, u.name from oddly.orders o
     join oddly.products p on p.id = o.product_id join oddly.users u on u.id = o.user_id
     order by o.status = 'pending' desc, o.created_at desc limit 200`,
  );
  return (
    <>
      <h1 className="text-3xl">{a("orders")}</h1>
      <p className="mt-3 max-w-3xl border-s-2 border-blue ps-4 text-mute">{a("ordersNote")}</p>
      {rows.length === 0 && <p className="mt-8 text-lg text-mute">{a("noOrders")}</p>}
      <ul className="mt-6 divide-y divide-line">
        {rows.map((o) => (
          <li key={o.id} className="grid gap-4 py-5 md:grid-cols-[1fr_auto] md:items-center">
            <div className="nums">
              <p className="font-display font-semibold"><bdi>#{o.number}</bdi> {field(o, "title", locale)}</p>
              <p className="text-mute">{o.name}{locale === "ar" ? "، " : ", "}<a className="link" dir="ltr" href={`mailto:${o.email}`}>{o.email}</a></p>
              <p className="text-sm text-mute">
                {o.method === "points" ? `${num(o.points, locale)} ${a("points")}` : money(o.amount_minor, o.currency, locale)}{locale === "ar" ? "، " : ", "}{date(o.created_at, locale)}{locale === "ar" ? "، " : ", "}
                <span className={o.status === "paid" ? "text-good" : o.status === "pending" ? "text-violet-soft" : ""}>{t(`order.${o.status}`)}</span>
              </p>
            </div>
            {o.status === "pending" && <OrderButtons id={o.id} />}
          </li>
        ))}
      </ul>
    </>
  );
}
