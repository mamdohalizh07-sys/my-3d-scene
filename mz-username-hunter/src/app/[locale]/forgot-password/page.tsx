import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth";
import { accountsEnabled } from "@/lib/env";
import { pageLocale, title, type LocaleParams } from "@/lib/server/page";
import { getSession } from "@/lib/server/session";

export const generateMetadata = title((t) => t.auth.forgotTitle);

export default async function Page({ params, searchParams }: LocaleParams & { searchParams: Promise<{ notice?: string }> }) {
  const { t, locale } = await pageLocale(params);
  if (!accountsEnabled) return <p className="msg warn">{t.auth.notConfigured}</p>;
  if (await getSession()) redirect(`/${locale}/hunt`);
  const { notice } = await searchParams;
  return <AuthForm mode="forgot" notice={typeof notice === "string" ? notice : undefined} />;
}
