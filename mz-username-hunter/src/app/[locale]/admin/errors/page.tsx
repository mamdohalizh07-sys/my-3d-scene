import { ResolveError } from "@/components/admin";
import { Time } from "@/components/i18n";
import { must } from "@/lib/server/api";
import { pageLocale, requireAdmin, title, type LocaleParams } from "@/lib/server/page";
import { supabaseAdmin } from "@/lib/supabase/server";

export const generateMetadata = title((t) => t.admin.tabs.errors);

export default async function Page({ params }: LocaleParams) {
  const { t, locale } = await pageLocale(params);
  await requireAdmin(locale);
  const rows = must(await supabaseAdmin().from("error_logs").select("id, source, message, context, created_at").is("resolved_at", null).order("id", { ascending: false }).limit(100)) as {
    id: number; source: string; message: string; context: object; created_at: string;
  }[];
  if (!rows.length) return <div className="panel empty"><p>{t.admin.noErrors}</p></div>;
  return (
    <div className="stack">
      <div><ResolveError id={null} /></div>
      <ul className="list panel">
        {rows.map((e) => (
          <li key={e.id} className="row between">
            <div style={{ minWidth: 0, flex: "1 1 260px" }}>
              <div className="small muted"><span className="mono">{e.source}</span> · <Time iso={e.created_at} /></div>
              <div dir="ltr" style={{ overflowWrap: "anywhere", textAlign: "start" }}>{e.message}</div>
              <code className="small muted" dir="ltr" style={{ overflowWrap: "anywhere" }}>{JSON.stringify(e.context)}</code>
            </div>
            <ResolveError id={e.id} />
          </li>
        ))}
      </ul>
    </div>
  );
}
