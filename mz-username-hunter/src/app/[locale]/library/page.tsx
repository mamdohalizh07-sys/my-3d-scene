import { Library } from "@/components/library";
import { pageLocale, title, type LocaleParams } from "@/lib/server/page";

export const generateMetadata = title((t) => t.nav.library);

export default async function Page({ params, searchParams }: LocaleParams & { searchParams: Promise<Record<string, string>> }) {
  return <Library {...await pageLocale(params)} query={await searchParams} />;
}
