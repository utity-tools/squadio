import { getTranslations } from "next-intl/server";

import { currentAccount, signUpOpen } from "@/auth/session";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/**
 * «Entrar» on the page not found of what an organization holds, for a signed-out request: most
 * likely a member whose session ended. Only while sign-up is open (ADR 0012): while it is off the
 * sign-in page has no buttons, for members either. Render it inside Suspense: it reads the request.
 */
export async function SignInWhenSignedOut() {
  // The request first: prerendering stops there, before anything reads the auth variables, which
  // a build does not hold.
  if (await currentAccount()) return null;
  if (!signUpOpen()) return null;
  const t = await getTranslations("NotFound");
  return (
    <Button asChild variant="outline">
      <Link href="/sign-in">{t("signIn")}</Link>
    </Button>
  );
}
