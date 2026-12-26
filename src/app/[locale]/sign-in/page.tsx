import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { signUpOpen } from "@/auth/session";
import { SignInFrame } from "@/components/account/sign-in-frame";
import {
  SignInIntro,
  SignInIntroLoading,
  SignInNote,
  SignInOptions,
  SignInOptionsLoading,
} from "@/components/account/sign-in-options";
import { StandaloneCard } from "@/components/ui/standalone";
import { assertLocale } from "@/i18n/locale";

/** A failed sign-in says so in the title too: it is what a screen reader announces on load. */
export async function generateMetadata({
  searchParams,
}: PageProps<"/[locale]/sign-in">): Promise<Metadata> {
  const t = await getTranslations("SignIn");
  const { error } = await searchParams;
  return { title: error !== undefined && signUpOpen() ? t("titleFailed") : t("title") };
}

/**
 * The sign-in page (P-06), over the background film (ADR 0018, amended 2026-12-10): what it says
 * and offers depend on the request.
 */
export default async function SignInPage({ searchParams }: PageProps<"/[locale]/sign-in">) {
  await assertLocale();
  const t = await getTranslations("SignIn");

  return (
    <SignInFrame
      note={
        <Suspense>
          <SignInNote />
        </Suspense>
      }
    >
      <StandaloneCard
        surface="glass"
        title={t("heading")}
        description={
          <Suspense fallback={<SignInIntroLoading />}>
            <SignInIntro />
          </Suspense>
        }
      >
        <Suspense fallback={<SignInOptionsLoading />}>
          <SignInOptions searchParams={searchParams} />
        </Suspense>
      </StandaloneCard>
    </SignInFrame>
  );
}
