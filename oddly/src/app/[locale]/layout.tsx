import "../globals.css";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { LocaleProvider } from "@/components/LocaleContext";
import { GuestSync } from "@/components/GuestSync";
import { currentUser } from "@/lib/auth";
import { dir, isLocale } from "@/lib/i18n";
import { ui } from "@/lib/ui";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#050409" };

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = ui(locale);
  const title = `ODDLY | ${t("home.title")}`;
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
    title: { default: title, template: "%s | ODDLY" },
    description: t("home.lead"),
    openGraph: { title, description: t("home.lead"), siteName: "ODDLY", locale: locale === "ar" ? "ar_SA" : "en_GB", type: "website" },
    twitter: { card: "summary_large_image" },
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await currentUser();
  return (
    <html lang={locale} dir={dir(locale)}>
      <body className="flex min-h-dvh flex-col">
        <LocaleProvider locale={locale}>
          <Header viewer={user && { name: user.name, balance: user.balance, admin: user.role === "admin" }} />
          <main id="main" className="flex-1">{children}</main>
          {user && <GuestSync />}
        </LocaleProvider>
      </body>
    </html>
  );
}
