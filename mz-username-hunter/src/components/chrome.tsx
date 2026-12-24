"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useUi } from "./i18n";
import { Icon, type IconName } from "./icons";

export function NavLinks({ items, className }: { items: { href: string; label: string; icon?: IconName }[]; className: string }) {
  const { t } = useUi();
  const path = usePathname();
  return (
    <nav className={className} aria-label={t.nav.main}>
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={path === i.href || (i.href.endsWith("/admin") && path.startsWith(i.href)) ? "page" : undefined}>
          {i.icon && <Icon name={i.icon} />}{i.label}
        </Link>
      ))}
    </nav>
  );
}

export function LocaleSwitch() {
  const { t, locale } = useUi();
  const path = usePathname();
  const query = useSearchParams().toString();
  const other = locale === "ar" ? "en" : "ar";
  // A full load, because <html lang dir> changes too.
  return (
    <a className="linkbtn" lang={other} hrefLang={other} style={{ minHeight: 44, display: "inline-flex", alignItems: "center" }}
      href={path.replace(/^\/(ar|en)/, `/${other}`) + (query ? `?${query}` : "")}>{t.nav.language}</a>
  );
}

export function ThemeToggle({ initial }: { initial: "dark" | "light" }) {
  const { t } = useUi();
  const [theme, setTheme] = useState(initial);
  const next = theme === "dark" ? "light" : "dark";
  const label = next === "light" ? t.nav.toLight : t.nav.toDark;
  return (
    <button type="button" className="icon" aria-label={label} title={label} onClick={() => {
      document.documentElement.dataset.theme = next;
      document.cookie = `theme=${next};path=/;max-age=31536000;samesite=lax`;
      setTheme(next);
    }}><Icon name={next === "light" ? "sun" : "moon"} /></button>
  );
}
