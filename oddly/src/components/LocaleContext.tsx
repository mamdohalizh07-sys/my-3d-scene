"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Locale } from "@/lib/i18n";
import { ui } from "@/lib/ui";

const Context = createContext<Locale>("ar");
export const LocaleProvider = ({ locale, children }: { locale: Locale; children: ReactNode }) => (
  <Context.Provider value={locale}>{children}</Context.Provider>
);
export function useLocale() {
  const locale = useContext(Context);
  return { locale, t: ui(locale) };
}
