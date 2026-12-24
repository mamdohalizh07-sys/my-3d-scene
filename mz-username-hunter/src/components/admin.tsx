"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Plan } from "@/lib/server/session";
import { call, fill, useErrorText, useUi } from "./i18n";
import { ConfirmDelete } from "./forms";

function useSave() {
  const { t, toast } = useUi();
  const router = useRouter();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  return {
    busy,
    save: async (path: string, data: unknown) => {
      setBusy(true);
      try {
        await call(path, "PATCH", data);
        toast(t.admin.updated);
        router.refresh();
      } catch (e) {
        toast(errorText(e));
        router.refresh();
      }
      setBusy(false);
    },
  };
}

export function UserControls({ id, email, planId, role, suspended, self, plans }: {
  id: string; email: string; planId: string; role: string; suspended: boolean; self: boolean; plans: { id: string; label: string }[];
}) {
  const { t } = useUi();
  const { busy, save } = useSave();
  const path = `/api/admin/users/${id}`;
  return (
    <div className="row">
      <select key={`p-${planId}`} className="input" style={{ width: "auto" }} aria-label={`${t.admin.plan}: ${email}`} defaultValue={planId} disabled={busy} onChange={(e) => save(path, { planId: e.target.value })}>
        {plans.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
      </select>
      {self ? <span className="muted small">{t.admin.you}</span> : (
        <>
          <select key={`r-${role}`} className="input" style={{ width: "auto" }} aria-label={`${t.admin.role}: ${email}`} defaultValue={role} disabled={busy} onChange={(e) => save(path, { role: e.target.value })}>
            <option value="user">{t.admin.roles.user}</option><option value="admin">{t.admin.roles.admin}</option>
          </select>
          <button type="button" className="btn sm" disabled={busy} onClick={() => save(path, { suspended: !suspended })}>{suspended ? t.admin.unsuspend : t.admin.suspend}</button>
          <ConfirmDelete path={path} label={t.admin.deleteUser} question={fill(t.admin.confirmDeleteUser, { email })} done={t.admin.updated} />
        </>
      )}
    </div>
  );
}

const NUMBERS = ["daily_generate_limit", "daily_check_limit", "max_batch", "max_favorites"] as const;

export function PlanEditor({ plan }: { plan: Plan }) {
  const { t, locale } = useUi();
  const { busy, save } = useSave();
  const f = t.admin.fields;
  const id = (k: string) => `${plan.id}-${k}`;
  return (
    <form className="panel stack" onSubmit={(e) => {
      e.preventDefault();
      const d = new FormData(e.currentTarget);
      const price = String(d.get("price_monthly")).trim();
      save(`/api/admin/plans/${plan.id}`, {
        name_ar: d.get("name_ar"), name_en: d.get("name_en"), currency: String(d.get("currency")).toUpperCase(),
        price_monthly: price === "" ? null : Number(price), is_active: d.get("is_active") === "on",
        ...Object.fromEntries(NUMBERS.map((k) => [k, Number(d.get(k))])),
      });
    }}>
      <h2>{locale === "ar" ? plan.name_ar : plan.name_en}</h2>
      {(["name_ar", "name_en"] as const).map((k) => (
        <div className="field" key={k}><label htmlFor={id(k)}>{f[k]}</label><input id={id(k)} name={k} className="input" defaultValue={plan[k]} required maxLength={60} /></div>
      ))}
      <div className="field"><label htmlFor={id("price")}>{f.price_monthly}</label><input id={id("price")} name="price_monthly" className="input" type="number" min={0} step="0.01" defaultValue={plan.price_monthly ?? ""} /></div>
      <div className="field"><label htmlFor={id("cur")}>{f.currency}</label><input id={id("cur")} name="currency" className="input code" defaultValue={plan.currency} required pattern="[A-Za-z]{3}" maxLength={3} /></div>
      {NUMBERS.map((k) => (
        <div className="field" key={k}><label htmlFor={id(k)}>{f[k]}</label><input id={id(k)} name={k} className="input" type="number" min={k === "max_batch" ? 1 : 0} max={k === "max_batch" ? 500 : undefined} step={1} defaultValue={plan[k]} required /></div>
      ))}
      <label className="check"><input type="checkbox" name="is_active" defaultChecked={plan.is_active} />{f.is_active}</label>
      <button className="btn primary" disabled={busy}>{busy ? t.common.saving : t.common.save}</button>
    </form>
  );
}

export interface AppSettings { generation_enabled: boolean; tiktok_check_enabled: boolean; tiktok_page_check_enabled: boolean; youtube_check_enabled: boolean; global_checks_per_minute: number; recheck_cooldown_seconds: number }

export function SettingsForm({ settings }: { settings: AppSettings }) {
  const { t } = useUi();
  const { busy, save } = useSave();
  const s = t.admin.settings;
  return (
    <form className="panel stack" style={{ maxWidth: 520 }} onSubmit={(e) => {
      e.preventDefault();
      const d = new FormData(e.currentTarget);
      save("/api/admin/settings", {
        generation_enabled: d.get("generation_enabled") === "on", tiktok_check_enabled: d.get("tiktok_check_enabled") === "on", tiktok_page_check_enabled: d.get("tiktok_page_check_enabled") === "on",
        youtube_check_enabled: d.get("youtube_check_enabled") === "on",
        global_checks_per_minute: Number(d.get("global_checks_per_minute")), recheck_cooldown_seconds: Number(d.get("recheck_cooldown_seconds")),
      });
    }}>
      {(["generation_enabled", "tiktok_check_enabled", "tiktok_page_check_enabled", "youtube_check_enabled"] as const).map((k) => (
        <label className="check" key={k}><input type="checkbox" name={k} defaultChecked={settings[k]} />{s[k]}</label>
      ))}
      <div className="field"><label htmlFor="gpm">{s.global_checks_per_minute}</label><input id="gpm" name="global_checks_per_minute" type="number" min={0} max={600} step={1} required className="input" defaultValue={settings.global_checks_per_minute} /></div>
      <div className="field"><label htmlFor="cool">{s.recheck_cooldown_seconds}</label><input id="cool" name="recheck_cooldown_seconds" type="number" min={10} max={86400} step={1} required className="input" defaultValue={settings.recheck_cooldown_seconds} /></div>
      <p className="small muted">{t.admin.settingsNote}</p>
      <button className="btn primary" disabled={busy}>{busy ? t.common.saving : t.common.save}</button>
    </form>
  );
}

const STATUSES = ["open", "in_progress", "resolved", "dismissed"] as const;

export function ReportEditor({ id, status, note }: { id: string; status: (typeof STATUSES)[number]; note: string }) {
  const { t } = useUi();
  const { busy, save } = useSave();
  return (
    <form className="stack" onSubmit={(e) => {
      e.preventDefault();
      const d = new FormData(e.currentTarget);
      save(`/api/admin/reports/${id}`, { status: d.get("status"), admin_note: d.get("note") });
    }}>
      <div className="field"><label htmlFor={`s-${id}`}>{t.library.status}</label>
        <select id={`s-${id}`} name="status" className="input" defaultValue={status}>{STATUSES.map((s) => <option key={s} value={s}>{t.report.status[s]}</option>)}</select></div>
      <div className="field"><label htmlFor={`n-${id}`}>{t.admin.note}</label><textarea id={`n-${id}`} name="note" className="input" style={{ minHeight: 72 }} defaultValue={note} maxLength={2000} /></div>
      <button className="btn sm" disabled={busy} style={{ justifySelf: "start" }}>{t.common.save}</button>
    </form>
  );
}

export function ResolveError({ id }: { id: number | null }) {
  const { t } = useUi();
  const { busy, save } = useSave();
  return <button type="button" className="btn sm" disabled={busy} onClick={() => save("/api/admin/errors", { id })}>{id ? t.admin.resolve : t.admin.resolveAll}</button>;
}
