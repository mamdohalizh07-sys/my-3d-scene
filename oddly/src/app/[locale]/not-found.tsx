"use client";

import Link from "next/link";
import { Glyph } from "@/components/Glyph";
import { useLocale } from "@/components/LocaleContext";

export default function NotFound() {
  const { locale, t } = useLocale();
  return (
    <div className="wrap grid min-h-dvh place-content-center justify-items-center text-center">
      <Glyph id="impossible" className="w-56" />
      <h1 className="mt-6 text-3xl">{t("404.title")}</h1>
      <Link href={`/${locale}`} className="btn btn-main mt-8">{t("404.home")}</Link>
    </div>
  );
}
