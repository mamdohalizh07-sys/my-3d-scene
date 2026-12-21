"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "./LocaleContext";
import { num } from "@/lib/i18n";

type Viewer = { name: string; balance: number; admin: boolean } | null;

export function Header({ viewer }: { viewer: Viewer }) {
  const { locale, t } = useLocale();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [shownPath, setShownPath] = useState(path);
  const toggle = useRef<HTMLButtonElement>(null);
  if (path !== shownPath) {
    setShownPath(path);
    setOpen(false);
  }

  useEffect(() => {
    const onScroll = () => setScrolled(scrollY > 24);
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);

  if (path.endsWith("/play")) return null;

  const links = [
    [`/${locale}/experiences`, t("nav.experiences")],
    [`/${locale}/store`, t("nav.store")],
    [`/${locale}/membership`, t("nav.membership")],
    ...(viewer?.admin ? [[`/${locale}/admin`, t("nav.admin")]] : []),
  ];
  const other = locale === "ar" ? "en" : "ar";
  const otherPath = path.replace(/^\/(ar|en)/, `/${other}`);
  const language = (
    <a
      href={otherPath}
      hrefLang={other}
      lang={other}
      className="inline-flex min-h-11 items-center px-2 text-sm text-mute hover:text-ink"
      onClick={() => {
        document.cookie = `oddly_locale=${other};path=/;max-age=31536000;samesite=lax`;
      }}
    >
      {other === "ar" ? "العربية" : "English"}
    </a>
  );
  const account = viewer ? (
    <Link href={`/${locale}/account`} className="btn btn-line btn-small">
      <span className="max-w-32 truncate">{viewer.name}</span>
      <span className="nums text-violet-soft">{num(viewer.balance, locale)}</span>
      <span className="sr-only">{t("nav.points")}</span>
    </Link>
  ) : (
    <Link href={`/${locale}/login`} className="btn btn-line btn-small">{t("nav.login")}</Link>
  );

  return (
    <header className={`fixed inset-x-0 top-0 z-40 border-b transition-colors duration-300 ${scrolled || open ? "border-line bg-void" : "border-transparent"}`}>
      <a href="#main" className="btn btn-main btn-small absolute start-4 top-3 -translate-y-24 focus:translate-y-0">{t("nav.skip")}</a>
      <div className="wrap flex h-18 items-center justify-between gap-6">
        <Link href={`/${locale}`} className="font-display text-xl font-extrabold tracking-[0.14em]" dir="ltr">ODDLY</Link>
        <nav className="hidden items-center gap-1 md:flex">
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={path.startsWith(href) ? "page" : undefined} className="inline-flex min-h-11 items-center px-3 text-mute hover:text-ink aria-[current]:text-ink">
              {label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-3 md:flex">{language}{account}</div>
        <button ref={toggle} className="btn btn-line btn-small md:hidden" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
          {t("nav.menu")}
        </button>
      </div>
      {open && (
        <nav id="mobile-menu" className="wrap veil flex h-[calc(100dvh-4.5rem)] flex-col gap-1 pb-8 pt-4 md:hidden">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="border-b border-line py-4 font-display text-2xl font-semibold">{label}</Link>
          ))}
          <div className="mt-6 flex items-center justify-between">{account}{language}</div>
        </nav>
      )}
    </header>
  );
}
