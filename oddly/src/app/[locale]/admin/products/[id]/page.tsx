import { notFound } from "next/navigation";
import { z } from "zod";
import { ProductForm } from "@/components/admin/forms";
import { adminUi } from "@/lib/admin-ui";
import { requireAdmin } from "@/lib/auth";
import type { Experience, Product } from "@/lib/data";
import { one, query } from "@/lib/db";
import { field, type Locale } from "@/lib/i18n";

export default async function EditProduct({ params }: PageProps<"/[locale]/admin/products/[id]">) {
  const { locale: l, id } = await params;
  const locale = l as Locale;
  await requireAdmin(locale);
  const isNew = id === "new";
  if (!isNew && !z.uuid().safeParse(id).success) notFound();
  const row = isNew ? null : (await one<Product>("select * from oddly.products where id = $1", [id])) ?? null;
  if (!isNew && !row) notFound();
  const experiences = await query<Experience>("select id, title_ar, title_en from oddly.experiences where status <> 'archived' order by sort");
  return (
    <>
      <h1 className="mb-8 text-3xl">{row ? field(row, "title", locale) : adminUi(locale)("newProduct")}</h1>
      <ProductForm key={id} row={row} experiences={experiences.map((e) => [e.id, field(e, "title", locale)])} />
    </>
  );
}
