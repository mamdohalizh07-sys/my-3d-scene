import Link from "next/link";
import { adminUi } from "@/lib/admin-ui";
import { requireAdmin } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { field, money, num, type Locale } from "@/lib/i18n";

export default async function Overview({ params }: PageProps<"/[locale]/admin">) {
  const locale = (await params).locale as Locale;
  await requireAdmin(locale);
  const a = adminUi(locale);
  const [stats, revenue, rows] = await Promise.all([
    one<{ users: number; plays: number; members: number; pending: number }>(
      `select (select count(*) from oddly.users)::int as users, (select coalesce(sum(plays), 0) from oddly.progress)::int as plays,
         (select count(*) from oddly.memberships where expires_at > now())::int as members, (select count(*) from oddly.orders where status = 'pending')::int as pending`,
    ),
    query<{ currency: string; total: number }>("select currency, sum(amount_minor)::int as total from oddly.orders where status = 'paid' and method = 'manual' group by currency order by currency"),
    query<{ id: string; title_ar: string; title_en: string; plays: number; players: number; average: number | null }>(
      `select e.id, e.title_ar, e.title_en, coalesce(sum(p.plays), 0)::int as plays, count(p.completed_at)::int as players,
         round(avg(p.best_score) filter (where p.completed_at is not null))::int as average
       from oddly.experiences e left join oddly.progress p on p.experience_id = e.id where e.status <> 'archived' group by e.id order by plays desc, e.sort`,
    ),
  ]);
  const tiles = [["statUsers", stats!.users, "users"], ["statPlays", stats!.plays, "experiences"], ["statMembers", stats!.members, "users"], ["statPending", stats!.pending, "orders"]] as const;
  return (
    <>
      <h1 className="sr-only">{a("overview")}</h1>
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
        {tiles.map(([k, v, to]) => (
          <Link key={k} href={`/${locale}/admin/${to}`} className="group">
            <span className={`nums block font-display text-4xl font-bold ${k === "statPending" && v ? "text-violet-soft" : ""}`}>{num(v, locale)}</span>
            <span className="text-mute group-hover:text-ink">{a(k)}</span>
          </Link>
        ))}
      </div>
      <section className="mt-12">
        <h2 className="text-xl">{a("revenue")}</h2>
        {revenue.length ? revenue.map((r) => <p key={r.currency} className="nums mt-2 font-display text-3xl font-bold">{money(r.total, r.currency, locale)}</p>) : <p className="mt-2 text-mute">{a("revenueNone")}</p>}
      </section>
      <section className="mt-12">
        <h2 className="text-xl">{a("popular")}</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="nums w-full min-w-[34rem] text-start">
            <thead className="text-sm text-mute"><tr>{(["experiences", "plays", "players", "average"] as const).map((k) => <th key={k} scope="col" className="border-b border-line py-3 pe-4 text-start font-normal">{a(k)}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line">
                  <td className="py-3 pe-4"><Link className="hover:text-violet-soft" href={`/${locale}/admin/experiences/${r.id}`}>{field(r, "title", locale)}</Link></td>
                  <td>{num(r.plays, locale)}</td><td>{num(r.players, locale)}</td><td>{r.average === null ? "" : num(r.average, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
