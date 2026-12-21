import type { Locale } from "@/lib/i18n";
import { ui } from "@/lib/ui";

export function Footer({ locale }: { locale: Locale }) {
  return (
    <footer className="mt-28 border-t border-line">
      <div className="wrap flex flex-wrap items-center justify-between gap-4 py-8 text-sm text-mute">
        <span className="font-display font-extrabold tracking-[0.14em] text-ink" dir="ltr">ODDLY</span>
        <span>{ui(locale)("foot.note")}</span>
      </div>
    </footer>
  );
}
