"use server";

import { randomBytes } from "node:crypto";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import type { AdminKey } from "@/lib/admin-ui";
import { categoryIds } from "@/lib/categories";
import { one, query } from "@/lib/db";
import { adjustPoints, settleOrder } from "@/lib/game";
import { isLocale } from "@/lib/i18n";
import { hashPassword } from "@/lib/password";
import { engineIds } from "@/experiences/types";
import { quizConfig } from "@/experiences/quiz/config";

export type AdminState = { error?: AdminKey; detail?: string; ok?: AdminKey; secret?: string; values?: Record<string, string> } | null;

const guard = (form: FormData) => {
  const l = form.get("locale");
  const locale = isLocale(l) ? l : "ar";
  return requireAdmin(locale).then((admin) => ({ admin, locale }));
};
const values = (form: FormData) =>
  Object.fromEntries([...form].filter(([k, v]) => typeof v === "string" && !k.startsWith("$"))) as Record<string, string>;
const refresh = () => revalidatePath("/[locale]", "layout");
const issues = (e: z.ZodError) => e.issues.slice(0, 5).map((i) => `${i.path.join(".") || "?"}: ${i.message}`).join("، ");
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80);
const text = (max: number) => z.string().trim().max(max);
const isUnique = (e: unknown) => (e as { code?: string })?.code === "23505";

const experienceForm = z.object({
  slug, title_ar: text(120).min(1), title_en: text(120).min(1), tagline_ar: text(200), tagline_en: text(200),
  description_ar: text(3000), description_en: text(3000),
  category: z.enum(categoryIds), engine: z.enum(engineIds), access: z.enum(["free", "premium"]), status: z.enum(["draft", "published", "archived"]),
  minutes: z.coerce.number().int().min(1).max(240), max_points: z.coerce.number().int().min(0).max(10000), sort: z.coerce.number().int().min(-10000).max(10000),
});

export async function saveExperience(_: AdminState, form: FormData): Promise<AdminState> {
  const { locale } = await guard(form);
  const v = values(form);
  const parsed = experienceForm.safeParse(v);
  if (!parsed.success) return { error: "errFields", detail: issues(parsed.error), values: v };
  const d = parsed.data;
  let config: unknown = {};
  if (d.engine === "quiz") {
    try {
      config = JSON.parse(v.config);
    } catch (e) {
      return { error: "errConfig", detail: (e as Error).message, values: v };
    }
    const quiz = quizConfig.safeParse(config);
    if (!quiz.success) return { error: "errConfig", detail: issues(quiz.error), values: v };
    config = quiz.data;
  }
  const row = [d.slug, d.category, d.engine, d.access, d.status, d.title_ar, d.title_en, d.tagline_ar, d.tagline_en, d.description_ar, d.description_en, d.minutes, d.max_points, d.sort, JSON.stringify(config)];
  let id = v.id;
  try {
    if (id) {
      await query(
        `update oddly.experiences set slug=$1, category=$2, engine=$3, access=$4, status=$5, title_ar=$6, title_en=$7, tagline_ar=$8, tagline_en=$9,
           description_ar=$10, description_en=$11, minutes=$12, max_points=$13, sort=$14, config=$15::text::jsonb, updated_at=now() where id=$16`,
        [...row, z.uuid().parse(id)],
      );
      // Saved half-finished plays may no longer fit the new content.
      await query("update oddly.progress set state = null where experience_id = $1 and state is not null", [id]);
    } else {
      const created = await one<{ id: string }>(
        `insert into oddly.experiences(slug, category, engine, access, status, title_ar, title_en, tagline_ar, tagline_en, description_ar, description_en, minutes, max_points, sort, config)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::text::jsonb) returning id`,
        row,
      );
      id = created!.id;
    }
  } catch (e) {
    if (isUnique(e)) return { error: "errSlug", values: v };
    throw e;
  }
  refresh();
  if (!v.id) redirect(`/${locale}/admin/experiences/${id}`);
  return { ok: "saved", values: v };
}

const productForm = z.object({
  slug, title_ar: text(120).min(1), title_en: text(120).min(1), description_ar: text(1000), description_en: text(1000),
  kind: z.enum(["experience", "membership"]),
  experience_id: z.union([z.literal(""), z.uuid()]).transform((x) => x || null),
  duration_days: z.union([z.literal("").transform(() => null), z.coerce.number().int().min(1).max(3650)]),
  price: z.coerce.number().min(0).max(1_000_000),
  currency: z.string().regex(/^[A-Z]{3}$/),
  points_price: z.union([z.literal("").transform(() => null), z.coerce.number().int().min(1).max(1_000_000)]),
  sort: z.coerce.number().int().min(-10000).max(10000),
});

export async function saveProduct(_: AdminState, form: FormData): Promise<AdminState> {
  const { locale } = await guard(form);
  const v = values(form);
  const parsed = productForm.safeParse(v);
  if (!parsed.success) return { error: "errFields", detail: issues(parsed.error), values: v };
  const d = parsed.data;
  const isMembership = d.kind === "membership";
  if (isMembership ? !d.duration_days : !d.experience_id) return { error: "errLink", values: v };
  const row = [d.slug, d.kind, isMembership ? null : d.experience_id, isMembership ? d.duration_days : null, d.title_ar, d.title_en, d.description_ar, d.description_en,
    Math.round(d.price * 100), d.currency, d.points_price, v.active === "on", d.sort];
  let id = v.id;
  try {
    if (id) {
      await query(
        `update oddly.products set slug=$1, kind=$2, experience_id=$3, duration_days=$4, title_ar=$5, title_en=$6, description_ar=$7, description_en=$8,
           price_minor=$9, currency=$10, points_price=$11, active=$12, sort=$13 where id=$14`,
        [...row, z.uuid().parse(id)],
      );
    } else {
      const created = await one<{ id: string }>(
        `insert into oddly.products(slug, kind, experience_id, duration_days, title_ar, title_en, description_ar, description_en, price_minor, currency, points_price, active, sort)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning id`,
        row,
      );
      id = created!.id;
    }
  } catch (e) {
    if (isUnique(e)) return { error: "errSlug", values: v };
    throw e;
  }
  refresh();
  if (!v.id) redirect(`/${locale}/admin/products/${id}`);
  return { ok: "saved", values: v };
}

export async function resolveOrder(form: FormData) {
  const { admin } = await guard(form);
  await settleOrder(z.uuid().parse(form.get("id")), form.get("to") === "paid" ? "paid" : "cancelled", admin.id);
  refresh();
}

export async function setRole(form: FormData) {
  const { admin } = await guard(form);
  const id = z.uuid().parse(form.get("id"));
  if (id === admin.id) return; // never lock yourself out
  await query("update oddly.users set role = $2 where id = $1", [id, form.get("role") === "admin" ? "admin" : "member"]);
  refresh();
}

export async function changePoints(_: AdminState, form: FormData): Promise<AdminState> {
  const { admin } = await guard(form);
  const delta = z.coerce.number().int().min(-100000).max(100000).refine((n) => n !== 0).safeParse(form.get("delta"));
  if (!delta.success) return { error: "errFields", detail: "±" };
  if (!(await adjustPoints(z.uuid().parse(form.get("id")), delta.data, admin.id))) return { error: "errPoints" };
  refresh();
  return { ok: "saved" };
}

export async function resetPassword(_: AdminState, form: FormData): Promise<AdminState> {
  const { admin } = await guard(form);
  const id = z.uuid().parse(form.get("id"));
  if (id === admin.id) return null;
  const secret = randomBytes(9).toString("base64url");
  await query("update oddly.users set password_hash = $2 where id = $1", [id, await hashPassword(secret)]);
  await query("delete from oddly.sessions where user_id = $1", [id]);
  return { secret };
}
