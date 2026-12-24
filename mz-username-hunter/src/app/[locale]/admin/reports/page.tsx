import Link from "next/link";
import { ReportEditor } from "@/components/admin";
import { Time } from "@/components/i18n";
import { Pager } from "@/components/pager";
import type { Dict } from "@/lib/i18n";
import { RULES, type Platform } from "@/lib/platforms";
import { must } from "@/lib/server/api";
import { pageLocale, requireAdmin, title, type LocaleParams } from "@/lib/server/page";
import { supabaseAdmin } from "@/lib/supabase/server";

export const generateMetadata = title((t) => t.admin.tabs.reports);
const SIZE = 20;

interface Row { id: string; user_id: string; type: keyof Dict["report"]["types"]; platform: Platform | null; username: string | null; message: string; status: keyof Dict["report"]["status"]; admin_note: string; created_at: string; updated_at: string }

export default async function Page({ params, searchParams }: LocaleParams & { searchParams: Promise<{ all?: string; page?: string }> }) {
  const { t, locale } = await pageLocale(params);
  await requireAdmin(locale);
  const sp = await searchParams;
  const all = sp.all === "1";
  const page = Math.min(10000, Math.max(1, Math.floor(Number(sp.page)) || 1));
  const db = supabaseAdmin();
  let q = db.from("reports").select("*", { count: "exact" });
  if (!all) q = q.in("status", ["open", "in_progress"]);
  const r = await q.order("created_at", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  const rows = (r.error?.code === "PGRST103" ? [] : must(r)) as Row[];
  const emails = new Map(await Promise.all([...new Set(rows.map((x) => x.user_id))].map(async (id) =>
    [id, (await db.auth.admin.getUserById(id)).data.user?.email ?? id] as const)));
  const base = `/${locale}/admin/reports`;
  return (
    <div className="stack">
      <div className="row"><Link className="btn sm" href={base} aria-current={all ? undefined : "page"}>{t.admin.openOnly}</Link><Link className="btn sm" href={`${base}?all=1`} aria-current={all ? "page" : undefined}>{t.admin.allItems}</Link></div>
      {rows.length === 0 ? <div className="panel empty"><p>{t.admin.noReports}</p></div> : rows.map((x) => (
        <section key={`${x.id}-${x.updated_at}`} className="panel two">
          <div className="stack" style={{ gap: ".4rem" }}>
            <h2>{t.report.types[x.type]}</h2>
            <p className="small muted" style={{ overflowWrap: "anywhere" }}>{t.admin.from} <span dir="ltr">{emails.get(x.user_id)}</span> · <Time iso={x.created_at} /></p>
            {(x.platform || x.username) && <p>{x.platform && RULES[x.platform].label} {x.username && <span className="mono">{x.username}</span>}</p>}
            <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{x.message}</p>
          </div>
          <ReportEditor id={x.id} status={x.status} note={x.admin_note} />
        </section>
      ))}
      <Pager t={t} page={page} total={r.count ?? 0} size={SIZE} href={(n) => `${base}?${all ? "all=1&" : ""}page=${n}`} />
    </div>
  );
}
