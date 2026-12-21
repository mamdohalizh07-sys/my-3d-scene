import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Player } from "@/components/Player";
import { engines } from "@/experiences/server";
import { currentUser } from "@/lib/auth";
import { getExperience, getProgress, hasAccess } from "@/lib/data";
import { field, type Locale } from "@/lib/i18n";

type Props = PageProps<"/[locale]/experiences/[slug]/play">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const e = await getExperience(slug, await currentUser());
  return { title: e ? field(e, "title", locale as Locale) : undefined, robots: { index: false } };
}

export default async function Play({ params }: Props) {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const user = await currentUser();
  const e = await getExperience(slug, user);
  if (!e) notFound();
  if (!(await hasAccess(user, e))) redirect(`/${locale}/experiences/${slug}`);
  const progress = user ? await getProgress(user.id, e.id) : undefined;
  return (
    <Player
      slug={e.slug}
      title={field(e, "title", locale)}
      engine={e.engine}
      content={engines[e.engine].content(e.config)}
      saved={progress?.state ?? null}
      signedIn={Boolean(user)}
    />
  );
}
