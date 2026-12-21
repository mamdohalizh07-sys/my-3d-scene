import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/AdminNav";
import { requireAdmin } from "@/lib/auth";
import { adminUi } from "@/lib/admin-ui";
import type { Locale } from "@/lib/i18n";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  const locale = (await params).locale as Locale;
  await requireAdmin(locale);
  return (
    <div className="wrap pb-24 pt-28">
      <p className="font-display text-mute">{adminUi(locale)("title")}</p>
      <AdminNav />
      {children}
    </div>
  );
}
