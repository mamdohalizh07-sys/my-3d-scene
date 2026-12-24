import { UserControls } from "@/components/admin";
import { Time } from "@/components/i18n";
import { Pager } from "@/components/pager";
import { num } from "@/lib/i18n";
import { must } from "@/lib/server/api";
import { pageLocale, requireAdmin, title, type LocaleParams } from "@/lib/server/page";
import type { Plan } from "@/lib/server/session";
import { supabaseAdmin } from "@/lib/supabase/server";

export const generateMetadata = title((t) => t.admin.tabs.users);
const SIZE = 25;

interface Row { id: string; email: string; display_name: string; role: string; is_suspended: boolean; created_at: string; last_sign_in_at: string | null; plan_id: string; generated_today: number; checked_today: number; total: number }

export default async function Page({ params, searchParams }: LocaleParams & { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { t, locale } = await pageLocale(params);
  const { user } = await requireAdmin(locale);
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const page = Math.min(10000, Math.max(1, Math.floor(Number(sp.page)) || 1));
  const db = supabaseAdmin();
  const rows = must(await db.rpc("admin_list_users", { p_search: q, p_limit: SIZE, p_offset: (page - 1) * SIZE })) as Row[];
  const plans = (must(await db.from("plans").select("*").order("sort_order")) as Plan[]).map((p) => ({ id: p.id, label: locale === "ar" ? p.name_ar : p.name_en }));
  const a = t.admin;
  return (
    <div className="stack">
      <form className="row" action={`/${locale}/admin/users`}>
        <div className="field" style={{ flex: "1 1 220px", maxWidth: 420 }}><label htmlFor="q">{a.searchUsers}</label><input id="q" name="q" className="input" defaultValue={q} type="search" maxLength={100} /></div>
        <button className="btn" style={{ alignSelf: "end" }}>{a.search}</button>
      </form>
      {rows.length === 0 ? <div className="panel empty"><p>{a.noUsers}</p></div> : (
        <ul className="list panel">
          {rows.map((u) => (
            <li key={u.id} className="row between">
              <div style={{ minWidth: 0 }}>
                <div style={{ overflowWrap: "anywhere" }}><b dir="ltr">{u.email}</b>{u.is_suspended && <span className="tag taken"> · {a.suspendedTag}</span>}</div>
                <div className="small muted">
                  {u.display_name && <>{u.display_name} · </>}{t.account.joined} <Time iso={u.created_at} dateOnly /> · {a.lastSeen}: {u.last_sign_in_at ? <Time iso={u.last_sign_in_at} /> : t.common.never}
                  <br />{a.today}: <span className="num">{num(u.generated_today)}</span> {a.genShort} · <span className="num">{num(u.checked_today)}</span> {a.checkShort}
                </div>
              </div>
              <UserControls id={u.id} email={u.email} planId={u.plan_id} role={u.role} suspended={u.is_suspended} self={u.id === user.id} plans={plans} />
            </li>
          ))}
        </ul>
      )}
      <Pager t={t} page={page} total={Number(rows[0]?.total ?? 0)} size={SIZE} href={(n) => `?${new URLSearchParams({ q, page: String(n) })}`} />
    </div>
  );
}
