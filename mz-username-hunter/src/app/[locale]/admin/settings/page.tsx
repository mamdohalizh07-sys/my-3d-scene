import { SettingsForm, type AppSettings } from "@/components/admin";
import { must } from "@/lib/server/api";
import { pageLocale, requireAdmin, title, type LocaleParams } from "@/lib/server/page";
import { supabaseAdmin } from "@/lib/supabase/server";

export const generateMetadata = title((t) => t.admin.tabs.settings);

export default async function Page({ params }: LocaleParams) {
  const { locale } = await pageLocale(params);
  await requireAdmin(locale);
  const s = must(await supabaseAdmin().from("app_settings").select("*").single());
  return <SettingsForm key={s.updated_at} settings={s as AppSettings} />;
}
