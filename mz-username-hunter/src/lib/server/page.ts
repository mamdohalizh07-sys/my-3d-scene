import "server-only";
import { notFound, redirect } from "next/navigation";
import { getDict, isLocale, type Dict, type Locale } from "../i18n";
import { supabaseUser } from "../supabase/server";
import { getSession } from "./session";

export type LocaleParams = { params: Promise<{ locale: string }> };

export async function pageLocale(params: Promise<{ locale: string }>): Promise<{ locale: Locale; t: Dict }> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { locale, t: getDict(locale) };
}

/** For pages that need a signed-in user. */
export async function requireUser(locale: Locale, opts: { allowSuspended?: boolean } = {}) {
  const user = await getSession();
  if (!user) redirect(`/${locale}/login`);
  if (user.isSuspended && !opts.allowSuspended) redirect(`/${locale}/account`);
  return { user, db: await supabaseUser() };
}

/** Admin pages do not reveal that they exist to anyone else. */
export async function requireAdmin(locale: Locale) {
  const ctx = await requireUser(locale);
  if (!ctx.user.isAdmin) notFound();
  return ctx;
}

export const title = (pick: (t: Dict) => string) =>
  async ({ params }: LocaleParams) => ({ title: pick((await pageLocale(params)).t) });
