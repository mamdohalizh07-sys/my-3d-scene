"use client";
import Link from "next/link";
import { useUi } from "@/components/i18n";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t, locale } = useUi();
  return (
    <div className="empty"><h1>{t.errors.pageTitle}</h1><p>{t.errors.pageText}</p>
      <div className="row"><button type="button" className="btn" onClick={reset}>{t.common.retry}</button><Link className="btn" href={`/${locale}/report`}>{t.nav.report}</Link></div>
    </div>
  );
}
