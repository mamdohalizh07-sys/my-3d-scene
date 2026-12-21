"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "@/components/LocaleContext";
import { adminUi } from "@/lib/admin-ui";

export function AdminNav() {
  const { locale } = useLocale();
  const path = usePathname();
  const a = adminUi(locale);
  const root = `/${locale}/admin`;
  const items = [[root, a("overview")], [`${root}/experiences`, a("experiences")], [`${root}/products`, a("products")], [`${root}/orders`, a("orders")], [`${root}/users`, a("users")]];
  return (
    <nav className="mb-10 mt-3 flex gap-1 overflow-x-auto border-b border-line">
      {items.map(([href, label]) => (
        <Link key={href} href={href} aria-current={(href === root ? path === root : path.startsWith(href)) ? "page" : undefined} className="inline-flex min-h-12 shrink-0 items-center border-b-2 border-transparent px-4 text-mute hover:text-ink aria-[current]:border-violet-soft aria-[current]:text-ink">{label}</Link>
      ))}
    </nav>
  );
}
