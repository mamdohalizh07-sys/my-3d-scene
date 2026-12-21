export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];
/** Text in every language the platform speaks. */
export type L = Record<Locale, string>;

export const isLocale = (v: unknown): v is Locale => locales.includes(v as Locale);
export const dir = (locale: Locale) => (locale === "ar" ? "rtl" : "ltr");
/** Latin digits in both languages, so scores and prices read the same everywhere. */
const tag = (locale: Locale) => (locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-GB");

export const num = (n: number, locale: Locale) => new Intl.NumberFormat(tag(locale)).format(n);
export const money = (minor: number, currency: string, locale: Locale) =>
  new Intl.NumberFormat(tag(locale), { style: "currency", currency, maximumFractionDigits: minor % 100 ? 2 : 0 }).format(minor / 100);
export const date = (d: Date | string, locale: Locale) =>
  new Intl.DateTimeFormat(tag(locale), { dateStyle: "medium", timeZone: "Asia/Riyadh" }).format(new Date(d));

/** Reads `title_ar` / `title_en` style columns. */
export function field<K extends string>(row: { [P in `${K}_${Locale}`]: string }, key: K, locale: Locale) {
  return row[`${key}_${locale}`];
}
