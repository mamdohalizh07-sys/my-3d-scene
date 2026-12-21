import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { currentUser } from "@/lib/auth";
import type { Locale } from "@/lib/i18n";
import { ui } from "@/lib/ui";

type Props = PageProps<"/[locale]/register">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: ui((await params).locale as Locale)("auth.register") };
}

export default async function Page({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const { next } = await searchParams;
  if (await currentUser()) redirect(`/${locale}/account`);
  return (
    <div className="mx-auto w-full max-w-md px-5 pb-20 pt-32 sm:pt-40">
      <h1 className="mb-8 text-4xl">{ui(locale)("auth.register")}</h1>
      <AuthForm mode="register" next={typeof next === "string" ? next : undefined} />
    </div>
  );
}
