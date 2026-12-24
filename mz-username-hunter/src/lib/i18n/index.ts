import { ar, type Dict } from "./ar";
import { en } from "./en";

export type { Dict };
export type Locale = "ar" | "en";
export const isLocale = (v: unknown): v is Locale => v === "ar" || v === "en";
export const getDict = (l: Locale): Dict => (l === "en" ? en : ar);

/** fill("Page {n}", { n: 2 }) */
export const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? `{${k}}`));

/** Gregorian calendar and Latin digits in both languages, matching the usernames. */
export const intlLocale = (l: Locale) => (l === "ar" ? "ar-u-ca-gregory-nu-latn" : "en-GB");
export const num = (n: number) => new Intl.NumberFormat("en-US").format(n);
