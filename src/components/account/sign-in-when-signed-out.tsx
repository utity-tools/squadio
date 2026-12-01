import { getTranslations } from "next-intl/server";

import { currentAccount } from "@/auth/session";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/**
 * «Entrar» on the page not found of what an organization holds, for a signed-out request: most
 * likely a member whose session ended. It shows even while sign-up is off, since members that
 * exist still sign in. Render it inside Suspense: it reads the request.
 */
export async function SignInWhenSignedOut() {
  if (await currentAccount()) return null;
  const t = await getTranslations("NotFound");
  return (
    <Button asChild variant="outline">
      <Link href="/sign-in">{t("signIn")}</Link>
    </Button>
  );
}
