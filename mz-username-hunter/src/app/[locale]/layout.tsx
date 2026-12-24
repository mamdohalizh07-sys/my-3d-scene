import "@fontsource-variable/readex-pro/wght.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { LocaleSwitch, NavLinks, ThemeToggle } from "@/components/chrome";
import { UiProvider } from "@/components/i18n";
import { SITE_URL } from "@/lib/env";
import { pageLocale, type LocaleParams } from "@/lib/server/page";
import { getSession } from "@/lib/server/session";

// Every page carries a per-request security nonce.
export const dynamic = "force-dynamic";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#08070c" };

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const { t, locale } = await pageLocale(params);
  return {
    metadataBase: SITE_URL ? new URL(SITE_URL) : undefined,
    title: { default: `${t.brand}: ${t.meta.title}`, template: `%s · ${t.brand}` },
    description: t.meta.description,
    applicationName: t.brand,
    openGraph: { title: `${t.brand}: ${t.meta.title}`, description: t.meta.description, locale: locale === "ar" ? "ar_SA" : "en_US", type: "website" },
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { t, locale } = await pageLocale(params);
  const user = await getSession();
  const theme = (await cookies()).get("theme")?.value === "light" ? "light" : "dark";
  const at = (p: string) => `/${locale}/${p}`;
  const member = user && !user.isSuspended;
  const top = member
    ? [
        { href: at("hunt"), label: t.nav.hunt }, { href: at("library"), label: t.nav.library }, { href: at("favorites"), label: t.nav.favorites },
        { href: at("dashboard"), label: t.nav.dashboard }, { href: at("history"), label: t.nav.history }, { href: at("account"), label: t.nav.account },
        ...(user.isAdmin ? [{ href: at("admin"), label: t.nav.admin }] : []),
      ]
    : [{ href: at("pricing"), label: t.nav.pricing }, ...(user ? [{ href: at("account"), label: t.nav.account }] : [])];

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} data-theme={theme}>
      <body className={member ? "has-tabbar" : undefined}>
        <UiProvider t={t} locale={locale}>
          <a href="#main" className="skip">{t.nav.skip}</a>
          <header className="top">
            <div className="wrap">
              <Link href={`/${locale}`} className="brand" aria-label={t.brand}><b>MZ</b><span>USERNAME HUNTER</span></Link>
              <NavLinks className="links" items={top} />
              <div className="grow" />
              <LocaleSwitch />
              <ThemeToggle initial={theme} />
              {!user && <Link href={at("login")} className="btn sm">{t.nav.login}</Link>}
            </div>
          </header>
          <main id="main" className="wrap" tabIndex={-1}>{children}</main>
          <footer className="foot">
            <div className="wrap">
              <p>{t.footer}</p>
              <nav aria-label={t.nav.privacy}>
                <Link href={at("pricing")}>{t.nav.pricing}</Link>
                <Link href={at("report")}>{t.nav.report}</Link>
                <Link href={at("privacy")}>{t.nav.privacy}</Link>
                <Link href={at("terms")}>{t.nav.terms}</Link>
              </nav>
            </div>
          </footer>
          {member && (
            <NavLinks className="tabbar" items={[
              { href: at("hunt"), label: t.nav.hunt, icon: "hunt" }, { href: at("library"), label: t.nav.library, icon: "list" },
              { href: at("favorites"), label: t.nav.favorites, icon: "star" }, { href: at("dashboard"), label: t.nav.dashboard, icon: "chart" },
              { href: at("account"), label: t.nav.account, icon: "user" },
            ]} />
          )}
        </UiProvider>
      </body>
    </html>
  );
}
