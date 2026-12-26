import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { currentAccount, signUpOpen } from "@/auth/session";
import { SignInButtons } from "@/components/account/sign-in-buttons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { currentLocale } from "@/i18n/locale";
import { Link, getPathname } from "@/i18n/navigation";
import { GUIDE_SCENARIO_ID } from "@/lib/demo/demo-ids";
import { invitationReturnPath } from "@/lib/invitations/return-path";

// The sign-in page's parts that read the request, each inside its own Suspense: the card's
// description, what the card offers and the quiet line below it (P-06). Each reads the request
// before the auth variables, which a build does not hold; the session is read once per request.

type SearchParams = PageProps<"/[locale]/sign-in">["searchParams"];

/** What the card says: who is signed in already, that sign-up is off, or what Squadio keeps. */
export async function SignInIntro() {
  const t = await getTranslations("SignIn");
  const account = await currentAccount();

  if (account) return t("signedIn", { name: account.name });
  return signUpOpen() ? t("intro") : t("closed");
}

/**
 * What the card offers: the way to the organization, the demo while sign-up is off, or the
 * providers. It reads Better Auth's `?error=` and `?next=`, the invitation's page to come back to
 * (ADR 0015); anything else leads to the organization page.
 */
export async function SignInOptions({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("SignIn");
  const account = await currentAccount();

  if (account) {
    return (
      <Button asChild size="lg" variant="outline">
        <Link href="/organization">{t("organization")}</Link>
      </Button>
    );
  }
  if (!signUpOpen()) {
    return (
      <Button asChild size="lg">
        <Link href={`/scenarios/${GUIDE_SCENARIO_ID}`}>{t("tryDemo")}</Link>
      </Button>
    );
  }
  const locale = await currentLocale();
  const { error, next } = await searchParams;
  return (
    <>
      {error !== undefined && (
        <p role="alert" className="text-center text-body text-status-bad-text">
          {t("failed")}
        </p>
      )}
      <SignInButtons
        callbackPath={invitationReturnPath(next) ?? getPathname({ href: "/organization", locale })}
        errorPath={getPathname({ href: "/sign-in", locale })}
      />
    </>
  );
}

/** The line below the card: the demo, for someone signed out while sign-up is open. */
export async function SignInNote() {
  if (await currentAccount()) return null;
  if (!signUpOpen()) return null;
  const t = await getTranslations("SignIn");
  return t.rich("note", {
    demo: (chunks) => (
      <Link
        href={`/scenarios/${GUIDE_SCENARIO_ID}`}
        className="rounded-sm font-medium text-foreground underline underline-offset-4"
      >
        {chunks}
      </Link>
    ),
  });
}

// The card's outline while the request is read, as the fallbacks of its two parts. Whether sign-up
// is open is only known then, so it has the size of the card with sign-up off, as production has it
// (ADR 0012). Opening sign-up makes the card taller: outline `intro` and two buttons then.

/** What the card will say, as bars: the words themselves, unseen, take the lines they will take. */
export function SignInIntroLoading() {
  const t = useTranslations("SignIn");
  return (
    <span
      aria-hidden="true"
      className="rounded-sm bg-muted box-decoration-clone motion-safe:animate-pulse"
    >
      <span className="invisible">{t("closed")}</span>
    </span>
  );
}

/** The button on its way, as tall as a large one. */
export function SignInOptionsLoading() {
  const t = useTranslations("Shell");
  return (
    <>
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <Skeleton className="h-10" />
    </>
  );
}
