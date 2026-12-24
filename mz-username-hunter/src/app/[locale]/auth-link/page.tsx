import { AuthLink } from "@/components/auth-link";
import { accountsEnabled } from "@/lib/env";
import { pageLocale, title, type LocaleParams } from "@/lib/server/page";

export const generateMetadata = title((t) => t.auth.loginTitle);

export default async function Page({ params }: LocaleParams) {
  const { t } = await pageLocale(params);
  if (!accountsEnabled) return <p className="msg warn">{t.auth.notConfigured}</p>;
  return <AuthLink />;
}
