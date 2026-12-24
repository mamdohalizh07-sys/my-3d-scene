import Link from "next/link";
import { PlanRequest } from "@/components/forms";
import { accountsEnabled } from "@/lib/env";
import { fill, num } from "@/lib/i18n";
import { pageLocale, title, type LocaleParams } from "@/lib/server/page";
import { getSession, type Plan } from "@/lib/server/session";
import { getUsage } from "@/lib/server/usage";
import { supabaseUser } from "@/lib/supabase/server";

export const generateMetadata = title((t) => t.pricing.title);

export default async function Page({ params }: LocaleParams) {
  const { t, locale } = await pageLocale(params);
  const p = t.pricing;
  const user = await getSession();
  const db = accountsEnabled ? await supabaseUser() : null;
  const plans = ((await db?.from("plans").select("*").eq("is_active", true).order("sort_order"))?.data ?? []) as Plan[];
  const current = user && db ? (await getUsage(db, user.id)).plan.id : null;
  return (
    <div className="stack-lg">
      <div className="stack"><h1>{p.title}</h1><p className="muted">{p.lead}</p></div>
      {plans.length === 0 && <p className="msg warn">{accountsEnabled ? p.unavailable : t.errors.not_configured}</p>}
      <div className="plans">
        {plans.map((x) => {
          const name = locale === "ar" ? x.name_ar : x.name_en;
          return (
            <section className="panel plan" key={x.id}>
              <h2>{name}</h2>
              <p className="price">{x.price_monthly === null ? p.noPrice : Number(x.price_monthly) === 0 ? p.free : <><span className="num">{num(Number(x.price_monthly))} {x.currency}</span> <small className="muted small">{p.perMonth}</small></>}</p>
              <ul>
                <li>{fill(p.features.gen, { n: num(x.daily_generate_limit) })}</li>
                <li>{fill(p.features.check, { n: num(x.daily_check_limit) })}</li>
                <li>{fill(p.features.batch, { n: num(x.max_batch) })}</li>
                <li>{fill(p.features.fav, { n: num(x.max_favorites) })}</li>
                <li>{p.features.export}</li>
              </ul>
              {current === x.id ? <p className="muted">{p.current}</p>
                : !user ? <Link className="btn block" href={`/${locale}/signup`}>{p.start}</Link>
                : x.id !== "free" && !user.isSuspended ? <PlanRequest planName={name} /> : null}
            </section>
          );
        })}
      </div>
      <p className="muted small">{p.note}</p>
    </div>
  );
}
