import Link from "next/link";
import { fill, type Dict } from "@/lib/i18n";

export function Pager({ t, page, total, size, href }: { t: Dict; page: number; total: number; size: number; href: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1 && page === 1) return null;
  return (
    <nav className="row between" aria-label={fill(t.common.page, { n: page, total: pages })}>
      {page > 1 ? <Link className="btn sm" href={href(page - 1)}>{t.common.prev}</Link> : <span />}
      <span className="muted small">{fill(t.common.page, { n: page, total: pages })}</span>
      {page < pages ? <Link className="btn sm" href={href(page + 1)}>{t.common.next}</Link> : <span />}
    </nav>
  );
}
