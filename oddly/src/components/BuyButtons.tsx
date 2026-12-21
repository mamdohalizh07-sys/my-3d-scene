"use client";

import Link from "next/link";
import { useActionState } from "react";
import { buy } from "@/app/actions";
import { num } from "@/lib/i18n";
import { useLocale } from "./LocaleContext";
import { Submit } from "./Submit";

export function BuyButtons({ product, points, balance, pending, signedIn }: {
  product: string; points: number | null; balance: number; pending: boolean; signedIn: boolean;
}) {
  const { locale, t } = useLocale();
  const [state, action] = useActionState(buy, null);
  if (!signedIn) return <Link className="btn btn-main w-full" href={`/${locale}/login?next=/${locale}/store`}>{t("store.login")}</Link>;
  const missing = points ? points - balance : 0;
  return (
    <form action={action} className="grid gap-2.5">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="product" value={product} />
      {points !== null && (
        <Submit name="method" value="points" disabled={missing > 0} className="btn btn-main w-full">
          {missing > 0 ? `${t("store.short")} ${num(missing, locale)} ${t("nav.points")}` : `${t("store.withPoints")} ${num(points, locale)} ${t("nav.points")}`}
        </Submit>
      )}
      <Submit name="method" value="manual" disabled={pending} className="btn btn-line w-full">{t(pending ? "store.pending" : "store.request")}</Submit>
      <p aria-live="polite" className={`text-sm ${state?.error ? "text-bad" : "text-good"}`}>{state?.error ? t(state.error) : state?.ok ? t(state.ok) : null}</p>
    </form>
  );
}
