import Link from "next/link";
import { DeleteAccount, LogoutButton, ProfileForm } from "@/components/forms";
import { Time } from "@/components/i18n";
import { pageLocale, requireUser, title, type LocaleParams } from "@/lib/server/page";
import { getUsage } from "@/lib/server/usage";

export const generateMetadata = title((t) => t.account.title);

export default async function Page({ params }: LocaleParams) {
  const { t, locale } = await pageLocale(params);
  const { user, db } = await requireUser(locale, { allowSuspended: true });
  const { plan } = await getUsage(db, user.id);
  const a = t.account;
  return (
    <div className="stack-lg" style={{ maxWidth: 640 }}>
      <div className="row between"><h1>{a.title}</h1><LogoutButton /></div>
      {user.isSuspended && <p className="msg err">{a.suspended}</p>}
      <section className="panel stack">
        <h2>{a.profile}</h2>
        <p style={{ overflowWrap: "anywhere" }}><span className="muted">{a.email}: </span><span dir="ltr">{user.email}</span></p>
        <p><span className="muted">{a.joined}: </span><Time iso={user.createdAt} dateOnly /></p>
        <p><span className="muted">{a.plan}: </span>{locale === "ar" ? plan.name_ar : plan.name_en} · <Link href={`/${locale}/pricing`}>{a.changePlan}</Link></p>
        {!user.isSuspended && <ProfileForm name={user.displayName} lang={user.locale} />}
      </section>
      {!user.isSuspended && (
        <section className="panel stack">
          <h2>{a.data}</h2>
          <p className="muted">{a.dataText}</p>
          <div className="row">
            <a className="btn sm" href={`/api/export?format=csv&lang=${locale}`} download>{t.library.exportCsv}</a>
            <a className="btn sm" href={`/api/export?format=xlsx&lang=${locale}`} download>{t.library.exportXlsx}</a>
            <Link className="btn sm" href={`/${locale}/history`}>{t.nav.history}</Link>
            {user.isAdmin && <Link className="btn sm" href={`/${locale}/admin`}>{t.nav.admin}</Link>}
          </div>
        </section>
      )}
      <section className="panel stack">
        <h2>{a.danger}</h2>
        <p className="muted">{a.dangerText}</p>
        <div><DeleteAccount /></div>
      </section>
    </div>
  );
}
