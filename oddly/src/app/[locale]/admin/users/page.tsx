import { UserControls } from "@/components/admin/forms";
import { adminUi } from "@/lib/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { date, num, type Locale } from "@/lib/i18n";

type Row = { id: string; name: string; email: string; role: "member" | "admin"; created_at: Date; balance: number; member_until: Date | null };

export default async function AdminUsers({ params, searchParams }: PageProps<"/[locale]/admin/users">) {
  const locale = (await params).locale as Locale;
  const admin = await requireAdmin(locale);
  const a = adminUi(locale);
  const { q } = await searchParams;
  const term = typeof q === "string" ? q.trim() : "";
  const rows = await query<Row>(
    `select u.id, u.name, u.email, u.role, u.created_at, coalesce((select sum(delta) from oddly.points_ledger where user_id = u.id), 0)::int as balance,
       (select expires_at from oddly.memberships where user_id = u.id and expires_at > now()) as member_until
     from oddly.users u where $1::text = '' or strpos(lower(u.name || ' ' || u.email), lower($1::text)) > 0 order by u.created_at desc limit 100`,
    [term],
  );
  return (
    <>
      <h1 className="text-3xl">{a("users")}</h1>
      <form className="mt-5 flex max-w-xl items-end gap-3">
        <div className="flex-1"><label className="label" htmlFor="q">{a("search")}</label><input id="q" name="q" type="search" className="input" defaultValue={term} /></div>
        <button className="btn btn-line">{a("find")}</button>
      </form>
      {rows.length === 0 && <p className="mt-8 text-lg text-mute">{a("noUsers")}</p>}
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {rows.map((u) => (
          <li key={u.id} className="grid gap-4 py-5 md:grid-cols-2">
            <div className="nums">
              <p className="font-display font-semibold">{u.name} {u.role === "admin" && <span className="text-sm text-violet-soft">{a("admin")}</span>}</p>
              <p className="text-mute"><bdi>{u.email}</bdi></p>
              <p className="text-sm text-mute">
                {num(u.balance, locale)} {a("points")}{locale === "ar" ? "، " : ", "}{a("joined")} {date(u.created_at, locale)}
                {u.member_until && <span className="text-good">{locale === "ar" ? "، " : ", "}<bdi>ODDLY+</bdi> {date(u.member_until, locale)}</span>}
              </p>
            </div>
            <UserControls id={u.id} role={u.role} self={u.id === admin.id} />
          </li>
        ))}
      </ul>
    </>
  );
}
