"use client";
import { useEffect, useRef } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { useUi } from "./i18n";

/** Turns the tokens at the end of an e-mailed link into a signed-in session. */
export function AuthLink() {
  const { t, locale } = useUi();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const hash = new URLSearchParams(location.hash.slice(1));
    // Take the tokens out of the address bar and history before anything else.
    history.replaceState(null, "", location.pathname);
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    const go = (path: string) => location.replace(`/${locale}/${path}`);
    if (!access_token || !refresh_token) return go("login?notice=link_invalid");
    supabaseBrowser().auth.setSession({ access_token, refresh_token }).then(
      ({ error }) => go(error ? "login?notice=link_invalid" : hash.get("type") === "recovery" ? "reset-password" : "hunt"),
      () => go("login?notice=link_invalid"),
    );
  }, [locale]);
  return <p className="msg" role="status">{t.auth.working}</p>;
}
