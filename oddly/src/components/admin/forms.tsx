"use client";

import { useActionState, useState, type ComponentProps, type ReactNode } from "react";
import { changePoints, resetPassword, resolveOrder, saveExperience, saveProduct, setRole, type AdminState } from "@/app/[locale]/admin/actions";
import { useLocale } from "@/components/LocaleContext";
import { Submit } from "@/components/Submit";
import { adminUi, type AdminKey } from "@/lib/admin-ui";
import { categories, categoryIds } from "@/lib/categories";
import type { Experience, Product } from "@/lib/data";
import { engineIds } from "@/experiences/types";

const useAdmin = () => {
  const { locale } = useLocale();
  return { locale, a: adminUi(locale) };
};

function Field({ name, label, hint, children }: { name: string; label: AdminKey; hint?: AdminKey; children: ReactNode }) {
  const { a } = useAdmin();
  return (
    <div>
      <label className="label" htmlFor={name}>{a(label)}</label>
      {children}
      {hint && <p className="mt-1.5 text-sm text-mute">{a(hint)}</p>}
    </div>
  );
}
const Input = ({ name, ...rest }: ComponentProps<"input"> & { name: string }) => <input id={name} name={name} className="input" {...rest} />;
const Area = ({ name, ...rest }: ComponentProps<"textarea"> & { name: string }) => <textarea id={name} name={name} className="input" rows={4} {...rest} />;
const Select = ({ name, options, ...rest }: ComponentProps<"select"> & { name: string; options: [string, string][] }) => (
  <select id={name} name={name} className="input" {...rest}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
);

function Outcome({ state }: { state: AdminState }) {
  const { a } = useAdmin();
  if (state?.error) return <p role="alert" className="rounded-md border border-bad/50 px-4 py-3 text-bad">{a(state.error)} {state.detail && <bdi dir="ltr">{state.detail}</bdi>}</p>;
  if (state?.ok) return <p role="status" className="text-good">{a(state.ok)}</p>;
  return null;
}

/** React resets a form after its action; the key re-seeds it with what was typed. */
const useSeed = (state: AdminState, row: Record<string, unknown>) => {
  const seed = state?.values ?? row;
  return { key: JSON.stringify(state?.values ?? null), get: (k: string) => String(seed[k] ?? "") };
};

export function ExperienceForm({ row, template }: { row: Experience | null; template: string }) {
  const { locale, a } = useAdmin();
  const [state, action] = useActionState(saveExperience, null);
  const { key, get } = useSeed(state, row
    ? { ...row, config: row.engine === "quiz" ? JSON.stringify(row.config, null, 2) : template }
    : { category: "mind", engine: "quiz", access: "free", status: "draft", minutes: 5, max_points: 150, sort: 100, config: template });
  return (
    <form action={action} key={key} className="grid gap-6">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="id" value={row?.id ?? ""} />
      <Outcome state={state} />
      <div className="grid gap-5 md:grid-cols-2">
        <Field name="title_ar" label="titleAr"><Input name="title_ar" dir="rtl" required defaultValue={get("title_ar")} /></Field>
        <Field name="title_en" label="titleEn"><Input name="title_en" dir="ltr" required defaultValue={get("title_en")} /></Field>
        <Field name="tagline_ar" label="taglineAr"><Input name="tagline_ar" dir="rtl" defaultValue={get("tagline_ar")} /></Field>
        <Field name="tagline_en" label="taglineEn"><Input name="tagline_en" dir="ltr" defaultValue={get("tagline_en")} /></Field>
        <Field name="description_ar" label="descriptionAr"><Area name="description_ar" dir="rtl" defaultValue={get("description_ar")} /></Field>
        <Field name="description_en" label="descriptionEn"><Area name="description_en" dir="ltr" defaultValue={get("description_en")} /></Field>
        <Field name="slug" label="slug" hint="slugHint"><Input name="slug" dir="ltr" required defaultValue={get("slug")} /></Field>
        <Field name="engine" label="engine" hint="engineHint"><Select name="engine" dir="ltr" defaultValue={get("engine")} options={engineIds.map((e) => [e, e])} /></Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field name="category" label="category"><Select name="category" defaultValue={get("category")} options={categoryIds.map((c) => [c, categories[c].name])} /></Field>
        <Field name="access" label="access"><Select name="access" defaultValue={get("access")} options={[["free", a("free")], ["premium", a("premium")]]} /></Field>
        <Field name="status" label="status"><Select name="status" defaultValue={get("status")} options={[["draft", a("draft")], ["published", a("published")], ["archived", a("archived")]]} /></Field>
        <Field name="minutes" label="minutes"><Input name="minutes" type="number" min={1} required defaultValue={get("minutes")} /></Field>
        <Field name="max_points" label="maxPoints"><Input name="max_points" type="number" min={0} required defaultValue={get("max_points")} /></Field>
        <Field name="sort" label="sort"><Input name="sort" type="number" required defaultValue={get("sort")} /></Field>
      </div>
      <Field name="config" label="config" hint="configHint"><Area name="config" dir="ltr" rows={16} spellCheck={false} className="input font-mono text-sm" defaultValue={get("config")} /></Field>
      <Submit className="btn btn-main justify-self-start">{a(row ? "save" : "create")}</Submit>
    </form>
  );
}

export function ProductForm({ row, experiences }: { row: Product | null; experiences: [string, string][] }) {
  const { locale, a } = useAdmin();
  const [state, action] = useActionState(saveProduct, null);
  const { key, get } = useSeed(state, row
    ? { ...row, price: row.price_minor / 100, active: row.active ? "on" : "" }
    : { kind: "experience", currency: "SAR", sort: 100, active: "on" });
  return (
    <form action={action} key={key} className="grid gap-6">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="id" value={row?.id ?? ""} />
      <Outcome state={state} />
      <div className="grid gap-5 md:grid-cols-2">
        <Field name="title_ar" label="titleAr"><Input name="title_ar" dir="rtl" required defaultValue={get("title_ar")} /></Field>
        <Field name="title_en" label="titleEn"><Input name="title_en" dir="ltr" required defaultValue={get("title_en")} /></Field>
        <Field name="description_ar" label="descriptionAr"><Area name="description_ar" dir="rtl" rows={3} defaultValue={get("description_ar")} /></Field>
        <Field name="description_en" label="descriptionEn"><Area name="description_en" dir="ltr" rows={3} defaultValue={get("description_en")} /></Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field name="kind" label="kind"><Select name="kind" defaultValue={get("kind")} options={[["experience", a("kindExperience")], ["membership", a("kindMembership")]]} /></Field>
        <Field name="experience_id" label="linked"><Select name="experience_id" defaultValue={get("experience_id")} options={[["", a("none")], ...experiences]} /></Field>
        <Field name="duration_days" label="days"><Input name="duration_days" type="number" min={1} defaultValue={get("duration_days")} /></Field>
        <Field name="price" label="price"><Input name="price" type="number" min={0} step="0.01" required defaultValue={get("price")} /></Field>
        <Field name="currency" label="currency"><Input name="currency" dir="ltr" pattern="[A-Z]{3}" required defaultValue={get("currency")} /></Field>
        <Field name="points_price" label="pointsPrice" hint="pointsHint"><Input name="points_price" type="number" min={1} defaultValue={get("points_price")} /></Field>
        <Field name="slug" label="slug" hint="slugHint"><Input name="slug" dir="ltr" required defaultValue={get("slug")} /></Field>
        <Field name="sort" label="sort"><Input name="sort" type="number" required defaultValue={get("sort")} /></Field>
        <label className="flex min-h-12 items-center gap-3 self-start sm:mt-7"><input type="checkbox" name="active" className="size-5 accent-violet" defaultChecked={get("active") === "on"} />{a("active")}</label>
      </div>
      <Submit className="btn btn-main justify-self-start">{a(row ? "save" : "create")}</Submit>
    </form>
  );
}

/** Asks in place, naming the consequence, before an action that reaches a customer. */
function Confirmed({ label, question, main, children }: { label: string; question: string; main?: boolean; children: ReactNode }) {
  const { a } = useAdmin();
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className={`btn btn-small ${main ? "btn-main" : "btn-line"}`} onClick={() => setAsking(true)}>{label}</button>;
  return (
    <span className="flex flex-wrap items-center gap-2 rounded-md border border-violet-soft p-2.5">
      <span className="text-sm">{question}</span>
      <Submit className="btn btn-main btn-small" onClick={() => setTimeout(() => setAsking(false))}>{label}</Submit>
      <button type="button" className="btn btn-line btn-small" onClick={() => setAsking(false)}>{a("back")}</button>
      {children}
    </span>
  );
}

export function OrderButtons({ id }: { id: string }) {
  const { locale, a } = useAdmin();
  return (
    <div className="flex flex-wrap gap-2">
      {(["paid", "cancelled"] as const).map((to) => (
        <form key={to} action={resolveOrder}>
          <input type="hidden" name="locale" value={locale} /><input type="hidden" name="id" value={id} /><input type="hidden" name="to" value={to} />
          <Confirmed main={to === "paid"} label={a(to === "paid" ? "confirm" : "cancel")} question={a(to === "paid" ? "confirmSure" : "cancelSure")}>{null}</Confirmed>
        </form>
      ))}
    </div>
  );
}

export function UserControls({ id, role, self }: { id: string; role: "member" | "admin"; self: boolean }) {
  const { locale, a } = useAdmin();
  const [points, pointsAction] = useActionState(changePoints, null);
  const [reset, resetAction] = useActionState(resetPassword, null);
  const hidden = <><input type="hidden" name="locale" value={locale} /><input type="hidden" name="id" value={id} /></>;
  return (
    <div className="grid gap-3">
      <form action={pointsAction} className="flex flex-wrap items-end gap-2">
        {hidden}
        <label className="text-sm text-mute">{a("adjust")}
          <input name="delta" type="number" required dir="ltr" className="input mt-1 min-h-11 w-32" title={a("adjustHint")} />
        </label>
        <Submit className="btn btn-line btn-small">{a("save")}</Submit>
      </form>
      <Outcome state={points} />
      {!self && (
        <div className="flex flex-wrap gap-2">
          <form action={setRole}>{hidden}<input type="hidden" name="role" value={role === "admin" ? "member" : "admin"} />
            <Confirmed label={a(role === "admin" ? "removeAdmin" : "makeAdmin")} question={a("roleSure")}>{null}</Confirmed>
          </form>
          <form action={resetAction}>{hidden}<Confirmed label={a("resetPassword")} question={a("resetSure")}>{null}</Confirmed></form>
        </div>
      )}
      {reset?.secret && <p role="status">{a("tempPassword")}: <code dir="ltr" className="select-all rounded bg-raised px-2 py-1">{reset.secret}</code></p>}
    </div>
  );
}
