"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Tabs({ items, label }: { items: { href: string; label: string }[]; label: string }) {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label={label}>
      {items.map((i) => <Link key={i.href} href={i.href} aria-current={path === i.href ? "page" : undefined}>{i.label}</Link>)}
    </nav>
  );
}
