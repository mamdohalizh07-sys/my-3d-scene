export interface ExportRow {
  username: string;
  platform: string;
  status: string;
  method: string;
  score: number;
  lastChecked: string;
  created: string;
}
export const EXPORT_KEYS = ["username", "platform", "status", "method", "score", "lastChecked", "created"] as const;

/** Quotes a CSV cell and defuses values a spreadsheet would run as a formula. */
export function csvCell(value: string | number): string {
  let s = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function toCsv(headers: string[], rows: ExportRow[]): string {
  const lines = [headers.map(csvCell).join(","), ...rows.map((r) => EXPORT_KEYS.map((k) => csvCell(r[k])).join(","))];
  // The BOM makes Excel read Arabic text as UTF-8.
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
