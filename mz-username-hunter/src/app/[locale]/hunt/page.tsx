import { Hunt } from "@/components/hunt";
import { pageLocale, requireUser, title, type LocaleParams } from "@/lib/server/page";
import { latestHunt } from "@/lib/server/hunts";
import { offeredPlatforms } from "@/lib/server/platforms";
import { getUsage } from "@/lib/server/usage";

export const generateMetadata = title((t) => t.hunt.title);

export default async function Page({ params }: LocaleParams) {
  const { t, locale } = await pageLocale(params);
  const { db, user } = await requireUser(locale);
  const [u, latest] = await Promise.all([getUsage(db, user.id), latestHunt(db, true)]);
  return (
    <div className="stack-lg">
      <h1>{t.hunt.title}</h1>
      <Hunt platforms={offeredPlatforms()} member={{ maxBatch: u.plan.max_batch, genLeft: u.genLeft, checkLeft: u.checkLeft, hunt: latest }} />
    </div>
  );
}
