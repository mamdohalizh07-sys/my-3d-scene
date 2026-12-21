import Link from "next/link";
import type { ReactNode } from "react";
import { categories } from "@/lib/categories";
import type { Experience } from "@/lib/data";
import { field, num, type Locale } from "@/lib/i18n";
import { ui } from "@/lib/ui";
import { Glyph, hues } from "./Glyph";

export function ExperienceCard({ e, locale, open }: { e: Experience; locale: Locale; open?: boolean }) {
  const t = ui(locale);
  return (
    <Link href={`/${locale}/experiences/${e.slug}`} className="group block h-full">
      <div className="relative grid aspect-[16/10] place-items-center overflow-hidden rounded-panel border border-line bg-deep transition-colors duration-300 group-hover:border-violet-soft">
        <div className="absolute inset-0" style={{ background: `radial-gradient(70% 90% at 50% 110%, ${hues[e.category]}40, transparent)` }} />
        <Glyph id={e.category} className="h-[82%] transition-transform duration-700 ease-out group-hover:scale-110" />
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <h3 className="text-lg">{field(e, "title", locale)}</h3>
        <span className={`shrink-0 text-sm ${e.access === "free" ? "text-good" : "text-violet-soft"}`}>
          {open && e.access === "premium" ? t("exp.owned") : t(e.access === "free" ? "exp.free" : "exp.premium")}
        </span>
      </div>
      <p className="mt-1 text-mute">{field(e, "tagline", locale)}</p>
      <p className="nums mt-2 text-sm text-mute">
        <bdi>{categories[e.category].name}</bdi>{locale === "ar" ? "، " : ", "}{num(e.minutes, locale)} {t("exp.minutes")}
      </p>
    </Link>
  );
}

export function Meter({ label, value, locale }: { label: ReactNode; value: number; locale: Locale }) {
  return (
    <div>
      <div className="flex justify-between gap-4 text-sm">
        <span>{label}</span>
        <span className="nums text-mute">{num(value, locale)}%</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-violet-soft" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
    </div>
  );
}

export function PageHead({ title, lead, children }: { title: ReactNode; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className="pb-10 pt-32 sm:pt-40">
      <h1 className="text-4xl sm:text-5xl">{title}</h1>
      {lead && <p className="mt-4 max-w-2xl text-lg text-mute">{lead}</p>}
      {children}
    </header>
  );
}
