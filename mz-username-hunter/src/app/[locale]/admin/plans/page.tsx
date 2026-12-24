import { PlanEditor } from "@/components/admin";
import { must } from "@/lib/server/api";
import { pageLocale, requireAdmin, title, type LocaleParams } from "@/lib/server/page";
import type { Plan } from "@/lib/server/session";
import { supabaseAdmin } from "@/lib/supabase/server";

export const generateMetadata = title((t) => t.admin.tabs.plans);

export default async function Page({ params }: LocaleParams) {
  const { t, locale } = await pageLocale(params);
  await requireAdmin(locale);
  const plans = must(await supabaseAdmin().from("plans").select("*").order("sort_order")) as (Plan & { updated_at: string })[];
  return (
    <div className="stack">
      <p className="msg">{t.admin.plansNote}</p>
      <div className="plans">{plans.map((p) => <PlanEditor key={`${p.id}-${p.updated_at}`} plan={p} />)}</div>
    </div>
  );
}
