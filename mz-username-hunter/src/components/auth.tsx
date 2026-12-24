"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { supabaseBrowser, supabaseMailer } from "@/lib/supabase/browser";
import { fill, useUi } from "./i18n";

type Mode = "login" | "signup" | "forgot" | "reset";

export function AuthForm({ mode, notice }: { mode: Mode; notice?: string }) {
  const { t, locale } = useUi();
  const a = t.auth;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [visible, setVisible] = useState(false);
  const heading = { login: a.loginTitle, signup: a.signupTitle, forgot: a.forgotTitle, reset: a.resetTitle }[mode];
  const submitText = { login: a.login, signup: a.signup, forgot: a.sendLink, reset: a.updatePassword }[mode];

  function explain(e: { code?: string; status?: number; name?: string }): string {
    const x = a.errors;
    if (e.status === 429 || e.code?.startsWith("over_")) return x.rate;
    if (e.name === "AuthSessionMissingError") return x.session;
    switch (e.code) {
      case "invalid_credentials": return x.invalid_credentials;
      case "email_not_confirmed": return x.email_not_confirmed;
      case "weak_password": return x.weak_password;
      case "same_password": return x.same_password;
      case "email_address_invalid": case "validation_failed": return x.email_invalid;
      case "signup_disabled": return x.signup_disabled;
      case "session_not_found": case "session_expired": return x.session;
      default: return x.unknown;
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    setError("");
    if (mode !== "reset" && !/^\S+@\S+\.\S+$/.test(email)) return setError(a.errors.email_invalid);
    if ((mode === "signup" || mode === "reset") && !(password.length >= 8 && /[a-z]/i.test(password) && /\d/.test(password))) return setError(a.errors.weak_password);
    setBusy(true);
    try {
      const auth = supabaseBrowser().auth;
      const back = `${location.origin}/${locale}/auth-link`;
      if (mode === "login") {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
        location.assign(`/${locale}/hunt`);
        return;
      }
      if (mode === "signup") {
        const { data, error } = await supabaseMailer().auth.signUp({
          email, password, options: { emailRedirectTo: back, data: { display_name: String(f.get("name") ?? "").trim().slice(0, 60), locale } },
        });
        if (error) throw error;
        if (data.session) { await auth.setSession(data.session); location.assign(`/${locale}/hunt`); return; }
        setDone(fill(a.checkEmail, { email }));
      }
      if (mode === "forgot") {
        const { error } = await supabaseMailer().auth.resetPasswordForEmail(email, { redirectTo: back });
        if (error) throw error;
        setDone(a.resetSent);
      }
      if (mode === "reset") {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        location.assign(`/${locale}/login?notice=password_updated`);
        return;
      }
    } catch (err) {
      setError(explain(err as object));
    }
    setBusy(false);
  }

  const notices: Record<string, [string, string]> = {
    link_invalid: ["warn", a.linkInvalid], password_updated: ["ok", a.passwordUpdated], account_deleted: ["ok", a.accountDeleted],
  };
  const n = notice ? notices[notice] : undefined;
  return (
    <div className="wrap narrow stack" style={{ padding: 0 }}>
      <h1>{heading}</h1>
      {n && <p className={`msg ${n[0]}`} role="status">{n[1]}</p>}
      {done ? <p className="msg ok" role="status">{done}</p> : (
        <form className="panel stack" onSubmit={submit} noValidate>
          {mode === "signup" && (
            <div className="field"><label htmlFor="name">{a.name}</label><input id="name" name="name" className="input" autoComplete="name" maxLength={60} /></div>
          )}
          {mode !== "reset" && (
            <div className="field"><label htmlFor="email">{a.email}</label><input id="email" name="email" type="email" dir="ltr" className="input" autoComplete="email" /></div>
          )}
          {mode !== "forgot" && (
            <div className="field">
              <label htmlFor="password">{mode === "reset" ? a.newPassword : a.password}</label>
              <input id="password" name="password" type={visible ? "text" : "password"} dir="ltr" className="input" maxLength={72} autoComplete={mode === "login" ? "current-password" : "new-password"} aria-describedby={mode === "login" ? undefined : "pw-hint"} />
              <label className="check small"><input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} /> {a.showPassword}</label>
              {mode !== "login" && <p id="pw-hint" className="small muted">{a.passwordHint}</p>}
            </div>
          )}
          {error && <p className="msg err" role="alert">{error}</p>}
          <button className="btn primary block" disabled={busy}>{busy ? a.working : submitText}</button>
          {mode === "signup" && <p className="small muted">{a.agree} <Link href={`/${locale}/terms`}>{t.nav.terms}</Link> {a.and} <Link href={`/${locale}/privacy`}>{t.nav.privacy}</Link>.</p>}
          {mode === "login" && <p><Link href={`/${locale}/forgot-password`}>{a.forgot}</Link></p>}
        </form>
      )}
      {mode === "login" && <p>{a.noAccount} <Link href={`/${locale}/signup`}>{t.nav.signup}</Link></p>}
      {(mode === "signup" || mode === "forgot") && <p>{a.haveAccount} <Link href={`/${locale}/login`}>{a.login}</Link></p>}
    </div>
  );
}
