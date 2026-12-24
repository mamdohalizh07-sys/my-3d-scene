import writeExcelFile from "write-excel-file/node";
import { EXPORT_KEYS, toCsv, type ExportRow } from "@/lib/export";
import { getDict, isLocale } from "@/lib/i18n";
import { RULES } from "@/lib/platforms";
import { logActivity, route } from "@/lib/server/api";
import { filterSchema, listResults } from "@/lib/server/library";
import type { ResultRow } from "@/lib/types";

const MAX_ROWS = 10_000;
const CHUNK = 1000;

export const GET = route({ name: "export", perMinute: 10 }, async ({ req, user, db, admin }) => {
  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") === "xlsx" ? "xlsx" : "csv";
  const lang = sp.get("lang");
  const locale = isLocale(lang) ? lang : user.locale;
  const t = getDict(locale);
  const filters = filterSchema.parse(Object.fromEntries(sp));

  const rows: ResultRow[] = [];
  for (let from = 0; from < MAX_ROWS; from += CHUNK) {
    const page = await listResults(db, filters, { from, to: from + CHUNK - 1, favorites: sp.get("favorites") === "1" });
    rows.push(...page.rows);
    if (page.rows.length < CHUNK) break;
  }
  const time = (iso: string) => iso.slice(0, 16).replace("T", " ") + " UTC";
  const data: ExportRow[] = rows.map((r) => ({
    username: r.username,
    platform: RULES[r.platform].label,
    status: r.last_checked_at ? t.status[r.status] : t.status.unchecked,
    method: t.method[r.method],
    score: r.score,
    lastChecked: r.last_checked_at ? time(r.last_checked_at) : "",
    created: time(r.created_at),
  }));
  const headers = EXPORT_KEYS.map((k) => t.exportColumns[k]);
  await logActivity(admin, user.id, "export", { format, rows: data.length });

  const name = `mz-usernames-${new Date().toISOString().slice(0, 10)}.${format}`;
  const common = { "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" };
  if (format === "csv") {
    return new Response(toCsv(headers, data), { headers: { ...common, "Content-Type": "text/csv; charset=utf-8" } });
  }
  const sheet = [
    headers.map((value) => ({ value, type: String, fontWeight: "bold" as const })),
    // Every cell is typed, so Excel never evaluates a name as a formula.
    ...data.map((r) => EXPORT_KEYS.map((k) => (k === "score" ? { value: r.score, type: Number } : { value: String(r[k]), type: String }))),
  ];
  const buffer = await writeExcelFile(sheet, {
    sheet: "Usernames",
    columns: [18, 12, 18, 22, 8, 22, 22].map((width) => ({ width })),
    stickyRowsCount: 1,
    rightToLeft: locale === "ar",
  }).toBuffer();
  return new Response(new Uint8Array(buffer), {
    headers: { ...common, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  });
});
