import { Tabs } from "@/components/tabs";
import { pageLocale, requireAdmin } from "@/lib/server/page";

export default async function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  const { t, locale } = await pageLocale(params);
  await requireAdmin(locale);
  const at = `/${locale}/admin`;
  const x = t.admin.tabs;
  return (
    <div className="stack-lg">
      <h1>{t.admin.title}</h1>
      <Tabs label={t.admin.title} items={[
        { href: at, label: x.overview }, { href: `${at}/users`, label: x.users }, { href: `${at}/plans`, label: x.plans },
        { href: `${at}/reports`, label: x.reports }, { href: `${at}/errors`, label: x.errors }, { href: `${at}/settings`, label: x.settings },
      ]} />
      {children}
    </div>
  );
}
