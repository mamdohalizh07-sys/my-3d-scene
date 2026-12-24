import Link from "next/link";
import { ReportForm } from "@/components/forms";
import { Time } from "@/components/i18n";
import { must } from "@/lib/server/api";
import { pageLocale, title, type LocaleParams } from "@/lib/server/page";
import { getSession } from "@/lib/server/session";
import { supabaseUser } from "@/lib/supabase/server";
import type { Dict } from "@/lib/i18n";
import { CONTACT_EMAIL } from "@/lib/env";

export const generateMetadata = title((t) => t.report.title);

interface Mine { id: string; type: keyof Dict["report"]["types"]; status: keyof Dict["report"]["status"]; message: string; admin_note: string; created_at: string }

export default async function Page({ params }: LocaleParams) {
  const { t, locale } = await pageLocale(params);
  const r = t.report;
  const user = await getSession();
  const mine = user ? must(await (await supabaseUser()).from("reports").select("id, type, status, message, admin_note, created_at").order("created_at", { ascending: false }).limit(20)) as Mine[] : [];
  return (
    <div className="stack-lg" style={{ maxWidth: 640 }}>
      <div><h1>{r.title}</h1><p className="muted">{r.lead}</p></div>
      {CONTACT_EMAIL && <p><a href={`mailto:${CONTACT_EMAIL}`} dir="ltr">{CONTACT_EMAIL}</a></p>}
      {!user ? <div className="panel stack"><p>{r.loginFirst}</p><div><Link className="btn" href={`/${locale}/login`}>{t.auth.login}</Link></div></div>
        : user.isSuspended ? <p className="msg err">{t.account.suspended}</p> : <ReportForm />}
      {mine.length > 0 && (
        <section className="stack"><h2>{r.mine}</h2><ul className="list panel">
          {mine.map((m) => (
            <li key={m.id} className="stack" style={{ gap: ".25rem" }}>
              <div className="row between"><b>{r.types[m.type]}</b><span className="small muted">{r.status[m.status]} · <Time iso={m.created_at} /></span></div>
              <p style={{ overflowWrap: "anywhere" }}>{m.message}</p>
              {m.admin_note && <p className="msg small"><b>{r.reply}: </b>{m.admin_note}</p>}
            </li>
          ))}
        </ul></section>
      )}
    </div>
  );
}
