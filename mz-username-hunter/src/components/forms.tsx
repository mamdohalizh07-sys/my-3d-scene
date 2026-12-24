"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { PLATFORMS, RULES } from "@/lib/platforms";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { call, fill, useErrorText, useUi } from "./i18n";

const REPORT_TYPES = ["wrong_result", "bug", "abuse", "upgrade_request", "other"] as const;

export function ReportForm() {
  const { t, toast } = useUi();
  const r = t.report;
  const router = useRouter();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setBusy(true);
    setError("");
    try {
      await call("/api/reports", "POST", { ...f, platform: f.platform || null });
      form.reset();
      toast(r.sent);
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    }
    setBusy(false);
  }
  return (
    <form className="panel stack" onSubmit={submit}>
      <div className="field"><label htmlFor="type">{r.type}</label>
        <select id="type" name="type" className="input">{REPORT_TYPES.map((x) => <option key={x} value={x}>{r.types[x]}</option>)}</select></div>
      <div className="field"><label htmlFor="platform">{r.platform}</label>
        <select id="platform" name="platform" className="input"><option value="" />{PLATFORMS.map((p) => <option key={p} value={p}>{RULES[p].label}</option>)}</select></div>
      <div className="field"><label htmlFor="username">{r.username}</label><input id="username" name="username" className="input code" maxLength={30} autoCapitalize="none" autoComplete="off" /></div>
      <div className="field"><label htmlFor="message">{r.message}</label><textarea id="message" name="message" className="input" required minLength={5} maxLength={2000} aria-describedby="message-h" /><p id="message-h" className="small muted">{r.messageHint}</p></div>
      {error && <p className="msg err" role="alert">{error}</p>}
      <button className="btn primary" disabled={busy}>{busy ? t.common.saving : r.send}</button>
    </form>
  );
}

export function PlanRequest({ planName }: { planName: string }) {
  const { t, toast } = useUi();
  const errorText = useErrorText();
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  return (
    <button type="button" className="btn block" disabled={state !== "idle"} onClick={async () => {
      setState("busy");
      try {
        await call("/api/reports", "POST", { type: "upgrade_request", message: fill(t.pricing.requestMessage, { plan: planName }) });
        setState("done");
      } catch (e) {
        toast(errorText(e));
        setState("idle");
      }
    }}>{state === "done" ? t.pricing.requested : t.pricing.request}</button>
  );
}

export function ProfileForm({ name, lang }: { name: string; lang: "ar" | "en" }) {
  const { t, toast } = useUi();
  const router = useRouter();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  return (
    <form className="stack" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setBusy(true);
      try {
        await call("/api/account", "PATCH", { displayName: f.get("displayName"), locale: f.get("locale") });
        toast(t.common.saved);
        router.refresh();
      } catch (err) {
        toast(errorText(err));
      }
      setBusy(false);
    }}>
      <div className="field"><label htmlFor="displayName">{t.auth.name}</label><input id="displayName" name="displayName" className="input" defaultValue={name} maxLength={60} autoComplete="name" /></div>
      <div className="field"><label htmlFor="locale">{t.account.language}</label>
        <select id="locale" name="locale" className="input" defaultValue={lang}><option value="ar">العربية</option><option value="en">English</option></select></div>
      <button className="btn" disabled={busy}>{busy ? t.common.saving : t.common.save}</button>
    </form>
  );
}

export function LogoutButton() {
  const { t, locale } = useUi();
  return (
    <button type="button" className="btn" onClick={async () => {
      await supabaseBrowser().auth.signOut({ scope: "local" });
      location.assign(`/${locale}`);
    }}>{t.nav.logout}</button>
  );
}

export function DeleteAccount() {
  const { t, locale } = useUi();
  const errorText = useErrorText();
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button type="button" className="btn danger" onClick={() => ref.current?.showModal()}>{t.account.deleteOpen}</button>
      <dialog ref={ref} aria-labelledby="del-title">
        <form className="stack" onSubmit={async (e) => {
          e.preventDefault();
          const password = new FormData(e.currentTarget).get("password");
          setBusy(true);
          setError("");
          try {
            await call("/api/account", "DELETE", { password });
            location.assign(`/${locale}/login?notice=account_deleted`);
          } catch (err) {
            setError(errorText(err));
            setBusy(false);
          }
        }}>
          <h2 id="del-title">{t.account.danger}</h2>
          <p>{t.account.dangerText}</p>
          <div className="field"><label htmlFor="del-pw">{t.account.deletePassword}</label><input id="del-pw" name="password" type="password" dir="ltr" className="input" autoComplete="current-password" required /></div>
          {error && <p className="msg err" role="alert">{error}</p>}
          <div className="row">
            <button className="btn danger" disabled={busy}>{busy ? t.auth.working : t.account.deleteConfirm}</button>
            <button type="button" className="btn" onClick={() => ref.current?.close()}>{t.common.cancel}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** A destructive button that asks first, in a dialog that names the target. */
export function ConfirmDelete({ path, question, label, done }: { path: string; question: string; label: string; done: string }) {
  const { t, toast } = useUi();
  const router = useRouter();
  const errorText = useErrorText();
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button type="button" className="btn sm danger" onClick={() => ref.current?.showModal()}>{label}</button>
      <dialog ref={ref} aria-label={label}>
        <div className="stack">
          <p style={{ overflowWrap: "anywhere" }}>{question}</p>
          <div className="row">
            <button type="button" className="btn danger" disabled={busy} onClick={async () => {
              setBusy(true);
              try {
                await call(path, "DELETE");
                ref.current?.close();
                toast(done);
                router.refresh();
              } catch (e) {
                toast(errorText(e));
              }
              setBusy(false);
            }}>{t.common.delete}</button>
            <button type="button" className="btn" onClick={() => ref.current?.close()}>{t.common.cancel}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
