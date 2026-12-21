"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { allowAttempt, clientIp, currentUser, endSession, startSession } from "@/lib/auth";
import { getExperience, hasAccess } from "@/lib/data";
import { one, query } from "@/lib/db";
import { purchase, recordCompletion } from "@/lib/game";
import { hashPassword, verifyPassword } from "@/lib/password";
import { isLocale, type Locale } from "@/lib/i18n";
import type { UiKey } from "@/lib/ui";
import { engines } from "@/experiences/server";
import type { Result } from "@/experiences/types";

export type FormState = { error?: UiKey; field?: string; ok?: UiKey; values?: Record<string, string> } | null;

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const localeOf = (form: FormData): Locale => {
  const v = form.get("locale");
  return isLocale(v) ? v : "ar";
};
/** Only paths on this site, in a known language. */
const safeNext = (v: string, locale: Locale) => (/^\/(ar|en)(\/[\w\-/]*)?$/.test(v) && !v.includes("//") ? v : `/${locale}/account`);

const DECOY = "AAAAAAAAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  const email = text(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  const values = { email };
  const ip = await clientIp();
  // Tight per person and place; loose per address, so strangers cannot lock an owner out.
  const key = `login:${email}:${ip}`;
  if (!(await allowAttempt(key, 10)) || !(await allowAttempt(`login:${email}`, 200)) || !(await allowAttempt(`login-ip:${ip}`, 50))) {
    return { error: "err.many", values };
  }
  const user = await one<{ id: string; password_hash: string }>("select id, password_hash from oddly.users where email = $1", [email]);
  // Unknown addresses cost the same time as known ones.
  const ok = await verifyPassword(password, user?.password_hash ?? DECOY);
  if (!user || !ok) return { error: "err.credentials", values };
  await query("delete from oddly.auth_attempts where key = $1", [key]);
  await startSession(user.id);
  redirect(safeNext(text(form, "next"), locale));
}

export async function register(_: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  const name = text(form, "name");
  const email = text(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  const values = { name, email };
  if (name.length < 2 || name.length > 40) return { error: "err.name", field: "name", values };
  if (!z.email().max(200).safeParse(email).success) return { error: "err.email", field: "email", values };
  if (password.length < 8 || password.length > 200) return { error: "err.password", field: "password", values };
  if (!(await allowAttempt(`register-ip:${await clientIp()}`, 20))) return { error: "err.many", values };
  const user = await one<{ id: string }>(
    "insert into oddly.users(email, name, password_hash) values ($1, $2, $3) on conflict (email) do nothing returning id",
    [email, name, await hashPassword(password)],
  );
  if (!user) return { error: "err.taken", field: "email", values };
  await startSession(user.id);
  redirect(safeNext(text(form, "next"), locale));
}

export async function logout(form: FormData) {
  await endSession();
  redirect(`/${localeOf(form)}`);
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) return { error: "err.generic" };
  const next = String(form.get("new") ?? "");
  if (next.length < 8 || next.length > 200) return { error: "err.password", field: "new" };
  if (!(await allowAttempt(`change:${user.id}`, 10))) return { error: "err.many" };
  const row = await one<{ password_hash: string }>("select password_hash from oddly.users where id = $1", [user.id]);
  if (!(await verifyPassword(String(form.get("current") ?? ""), row!.password_hash))) return { error: "err.current", field: "current" };
  await query("update oddly.users set password_hash = $2 where id = $1", [user.id, await hashPassword(next)]);
  await query("delete from oddly.sessions where user_id = $1", [user.id]);
  await startSession(user.id);
  return { ok: "auth.changed" };
}

const savedState = z.object({ stage: z.number().int().min(0).max(50), answers: z.record(z.string(), z.unknown()) });

export async function saveProgress(slug: string, state: unknown) {
  const user = await currentUser();
  const e = user && (await getExperience(String(slug), user));
  if (!user || !e || !(await hasAccess(user, e))) return;
  const json = JSON.stringify(savedState.parse(state));
  if (json.length > 10_000) return;
  await query(
    `insert into oddly.progress(user_id, experience_id, state) values ($1, $2, $3::text::jsonb)
     on conflict (user_id, experience_id) do update set state = excluded.state, updated_at = now()`,
    [user.id, e.id, json],
  );
}

export type Completion =
  | { ok: true; result: Result; guest: true }
  | { ok: true; result: Result; guest: false; points: number; unlocked: string[]; best: number }
  | { ok: false };

export async function completeExperience(slug: string, answers: unknown): Promise<Completion> {
  const user = await currentUser();
  const e = await getExperience(String(slug), user);
  if (!e || !(await hasAccess(user, e))) return { ok: false };
  let result: Result;
  try {
    result = engines[e.engine].score(e.config, answers);
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false };
    throw error;
  }
  if (!user) return { ok: true, guest: true, result };
  return { ok: true, guest: false, result, ...(await recordCompletion(user.id, e, result)) };
}

export async function buy(_: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  const user = await currentUser();
  if (!user) redirect(`/${locale}/login?next=/${locale}/store`);
  const id = z.uuid().safeParse(text(form, "product"));
  if (!id.success) return { error: "store.gone" };
  const outcome = await purchase(user.id, id.data, text(form, "method") === "points" ? "points" : "manual");
  revalidatePath("/[locale]", "layout");
  switch (outcome) {
    case "paid": return { ok: "store.paid" };
    case "requested": return { ok: "store.requested" };
    case "owned": return { ok: "store.owned" };
    case "short": return { error: "store.shortMsg" };
    case "gone": return { error: "store.gone" };
  }
}
