import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ExperienceForm } from "@/components/admin/forms";
import { quizTemplate } from "@/experiences/quiz/config";
import { adminUi } from "@/lib/admin-ui";
import { requireAdmin } from "@/lib/auth";
import type { Experience } from "@/lib/data";
import { one } from "@/lib/db";
import { field, type Locale } from "@/lib/i18n";

export default async function EditExperience({ params }: PageProps<"/[locale]/admin/experiences/[id]">) {
  const { locale: l, id } = await params;
  const locale = l as Locale;
  await requireAdmin(locale);
  const a = adminUi(locale);
  const isNew = id === "new";
  if (!isNew && !z.uuid().safeParse(id).success) notFound();
  const row = isNew ? null : (await one<Experience>("select * from oddly.experiences where id = $1", [id])) ?? null;
  if (!isNew && !row) notFound();
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl">{row ? field(row, "title", locale) : a("newExperience")}</h1>
        {row && <Link className="btn btn-line" href={`/${locale}/experiences/${row.slug}`}>{a("preview")}</Link>}
      </div>
      <ExperienceForm key={id} row={row} template={JSON.stringify(quizTemplate, null, 2)} />
    </>
  );
}
