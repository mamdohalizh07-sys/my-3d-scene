"use client";

import Link from "next/link";
import { useActionState } from "react";
import { changePassword, login, register, type FormState } from "@/app/actions";
import { useLocale } from "./LocaleContext";
import { Submit } from "./Submit";

function Field({ name, label, state, hint, ...rest }: { name: string; label: string; hint?: string; state: FormState } & React.ComponentProps<"input">) {
  const { t } = useLocale();
  const bad = state?.field === name && state.error;
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} className="input" required aria-invalid={Boolean(bad)} aria-describedby={bad || hint ? `${name}-note` : undefined} defaultValue={state?.values?.[name]} {...rest} />
      {(bad || hint) && <p id={`${name}-note`} className={`mt-1.5 text-sm ${bad ? "text-bad" : "text-mute"}`}>{bad ? t(bad) : hint}</p>}
    </div>
  );
}

export function AuthForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
  const { locale, t } = useLocale();
  const [state, action] = useActionState(mode === "login" ? login : register, null);
  const isNew = mode === "register";
  const suffix = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <form action={action} className="grid gap-5" key={JSON.stringify(state?.values ?? null)}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next ?? ""} />
      {state?.error && !state.field && <p role="alert" className="rounded-md border border-bad/50 px-4 py-3 text-bad">{t(state.error)}</p>}
      {isNew && <Field name="name" label={t("auth.name")} state={state} autoComplete="nickname" minLength={2} maxLength={40} />}
      <Field name="email" label={t("auth.email")} state={state} type="email" dir="ltr" autoComplete="email" />
      <Field name="password" label={t("auth.password")} state={state} type="password" dir="ltr" autoComplete={isNew ? "new-password" : "current-password"} minLength={isNew ? 8 : undefined} hint={isNew ? t("auth.passwordHint") : undefined} />
      <Submit className="btn btn-main w-full">{t(isNew ? "auth.register" : "auth.login")}</Submit>
      <p className="text-mute">
        {t(isNew ? "auth.haveAccount" : "auth.noAccount")}{" "}
        <Link className="link" href={`/${locale}/${isNew ? "login" : "register"}${suffix}`}>{t(isNew ? "auth.login" : "auth.register")}</Link>
      </p>
    </form>
  );
}

export function PasswordForm() {
  const { t } = useLocale();
  const [state, action] = useActionState(changePassword, null);
  return (
    <form action={action} className="grid max-w-md gap-5">
      {state?.ok && <p role="status" className="text-good">{t(state.ok)}</p>}
      {state?.error && !state.field && <p role="alert" className="text-bad">{t(state.error)}</p>}
      <Field name="current" label={t("auth.current")} state={state} type="password" dir="ltr" autoComplete="current-password" />
      <Field name="new" label={t("auth.new")} state={state} type="password" dir="ltr" autoComplete="new-password" minLength={8} hint={t("auth.passwordHint")} />
      <Submit className="btn btn-line justify-self-start">{t("auth.change")}</Submit>
    </form>
  );
}
