"use client";

import { useLocale } from "@/components/LocaleContext";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useLocale();
  return (
    <div className="wrap grid min-h-dvh place-content-center justify-items-center text-center">
      <h1 className="text-3xl">{t("error.title")}</h1>
      <button className="btn btn-main mt-8" onClick={reset}>{t("error.retry")}</button>
    </div>
  );
}
