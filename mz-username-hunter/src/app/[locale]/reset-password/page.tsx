import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth";
import { accountsEnabled } from "@/lib/env";
import { pageLocale, title, type LocaleParams } from "@/lib/server/page";
import { getSession } from "@/lib/server/session";

export const generateMetadata = title((t) => t.auth.resetTitle);

export default async function Page({ params, searchParams }: LocaleParams & { searchParams: Promise<{ notice?: string }> }) {
  const { t, locale } = await pageLocale(params);
  if (!accountsEnabled) return <p className="msg warn">{t.auth.notConfigured}</p>;
  // The e-mailed link signs the user in; without that there is nothing to reset.
  if (!(await getSession())) redirect(`/${locale}/login?notice=link_invalid`);
  const { notice } = await searchParams;
  return <AuthForm mode="reset" notice={typeof notice === "string" ? notice : undefined} />;
}
