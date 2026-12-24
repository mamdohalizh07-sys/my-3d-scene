import Link from "next/link";
import { Hunt } from "@/components/hunt";
import { StatusTag } from "@/components/status";
import { accountsEnabled } from "@/lib/env";
import { pageLocale, type LocaleParams } from "@/lib/server/page";
import { offeredPlatforms } from "@/lib/server/platforms";
import { getSession } from "@/lib/server/session";

export default async function Home({ params }: LocaleParams) {
  const { t, locale } = await pageLocale(params);
  const user = await getSession();
  const h = t.home;
  return (
    <>
      <div className="hero">
        <h1>{h.title}</h1>
        <p>{h.lead}</p>
        {user && <div><Link className="btn primary" href={`/${locale}/hunt`}>{t.hunt.submit}</Link></div>}
      </div>
      {!user && <Hunt platforms={offeredPlatforms()} guestChecks={accountsEnabled} />}
      <section className="band stack">
        <h2>{h.truthTitle}</h2>
        <p className="muted">{h.truthLead}</p>
        <dl className="truth">
          {(["available_confirmed", "taken", "unconfirmed", "invalid"] as const).map((s) => (
            <div key={s}><dt><StatusTag t={t} status={s} /></dt><dd>{h.truth[s]}</dd></div>
          ))}
        </dl>
      </section>
      <section className="band stack">
        <h2>{h.platformsTitle}</h2>
        <div className="two">
          <div className="stack"><h3>TikTok</h3><p className="muted">{h.tiktok}</p></div>
          {offeredPlatforms().includes("youtube") && <div className="stack"><h3>YouTube</h3><p className="muted">{h.youtube}</p></div>}
          <div className="stack"><h3>Snapchat</h3><p className="muted">{h.snapchat}</p></div>
        </div>
      </section>
      {!user && (
        <section className="band panel stack">
          <h2>{h.joinTitle}</h2>
          <p className="muted">{h.joinText}</p>
          <div className="row"><Link className="btn" href={`/${locale}/signup`}>{t.pricing.start}</Link></div>
        </section>
      )}
    </>
  );
}
