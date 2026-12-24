import Link from "next/link";
import { CONTACT_EMAIL } from "@/lib/env";
import { pageLocale, title, type LocaleParams } from "@/lib/server/page";

export const generateMetadata = title((t) => t.nav.privacy);

export default async function Page({ params }: LocaleParams) {
  const { t, locale } = await pageLocale(params);
  return (
    <article className="stack-lg">
      <div className="stack"><h1>{t.nav.privacy}</h1><p className="msg warn small">{t.legal.updated}</p></div>
      {t.legal.privacy.map(([h, p]) => <section key={h} className="stack" style={{ gap: ".4rem" }}><h2>{h}</h2><p>{p}</p></section>)}
      <p>{t.legal.contact} {CONTACT_EMAIL ? <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr">{CONTACT_EMAIL}</a> : <Link href={`/${locale}/report`}>{t.legal.contactFallback}</Link>}</p>
    </article>
  );
}
