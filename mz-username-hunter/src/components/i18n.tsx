"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { fill, intlLocale, type Dict, type Locale } from "@/lib/i18n";

interface Ui {
  t: Dict;
  locale: Locale;
  toast: (message: string) => void;
}
const UiContext = createContext<Ui | null>(null);

export function UiProvider({ t, locale, children }: { t: Dict; locale: Locale; children: ReactNode }) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useCallback((m: string) => {
    setMessage(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), 5000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <UiContext value={{ t, locale, toast }}>
      {children}
      <div role="status" aria-live="polite">{message && <div className="toast">{message}</div>}</div>
    </UiContext>
  );
}

export function useUi(): Ui {
  const ui = useContext(UiContext);
  if (!ui) throw new Error("UiProvider is missing");
  return ui;
}

export class RequestError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

/** Calls our own API and turns every failure into a code the dictionary knows. */
export async function call<T = unknown>(path: string, method: string, data?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: data === undefined ? undefined : { "content-type": "application/json" },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  } catch {
    throw new RequestError("offline");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new RequestError(json?.error?.issue ?? json?.error?.code ?? "server_error");
  return json as T;
}

export function useErrorText() {
  const { t } = useUi();
  return useCallback((e: unknown) => {
    const code = e instanceof RequestError ? e.code : "server_error";
    const known = t.errors as Record<string, string>;
    // Schema messages we have no text for are plain input problems.
    return known[code] ?? t.errors.bad_request;
  }, [t]);
}

const noop = () => () => {};
/** UTC on the server, the visitor's own time zone once hydrated. */
export function Time({ iso, dateOnly }: { iso: string; dateOnly?: boolean }) {
  const { locale } = useUi();
  const local = useSyncExternalStore(noop, () => true, () => false);
  const text = new Intl.DateTimeFormat(intlLocale(locale), {
    dateStyle: "medium", ...(dateOnly ? {} : { timeStyle: "short" }), ...(local ? {} : { timeZone: "UTC" }),
  }).format(new Date(iso));
  return <time dateTime={iso}>{text}</time>;
}

export { fill };
