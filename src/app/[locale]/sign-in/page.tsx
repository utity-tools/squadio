import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { signUpOpen } from "@/auth/session";
import { SignInIntro, SignInNote, SignInOptions } from "@/components/account/sign-in-options";
import { Standalone, StandaloneCard } from "@/components/ui/standalone";
import { assertLocale } from "@/i18n/locale";

/** A failed sign-in says so in the title too: it is what a screen reader announces on load. */
export async function generateMetadata({
  searchParams,
}: PageProps<"/[locale]/sign-in">): Promise<Metadata> {
  const t = await getTranslations("SignIn");
  const { error } = await searchParams;
  return { title: error !== undefined && signUpOpen() ? t("titleFailed") : t("title") };
}

/** The sign-in page, a standalone page (P-06): what it says and offers depend on the request. */
export default async function SignInPage({ searchParams }: PageProps<"/[locale]/sign-in">) {
  await assertLocale();
  const t = await getTranslations("SignIn");

  return (
    <Standalone
      footer={
        <Suspense>
          <SignInNote />
        </Suspense>
      }
    >
      <StandaloneCard
        title={t("heading")}
        description={
          <Suspense>
            <SignInIntro />
          </Suspense>
        }
      >
        <Suspense>
          <SignInOptions searchParams={searchParams} />
        </Suspense>
      </StandaloneCard>
    </Standalone>
  );
}
