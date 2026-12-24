"use client";
import Link from "next/link";
import { useUi } from "@/components/i18n";

export default function NotFound() {
  const { t, locale } = useUi();
  return <div className="empty"><h1>{t.errors.notFoundTitle}</h1><p>{t.errors.notFoundText}</p><Link className="btn" href={`/${locale}`}>{t.nav.home}</Link></div>;
}
