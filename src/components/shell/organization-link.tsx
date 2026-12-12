import { getTranslations } from "next-intl/server";

import { currentAccount } from "@/auth/session";

import { SectionLink } from "./section-link";

/**
 * The sidebar's Organización section, for a signed-in account only: a visitor has no organization
 * page to go to. Render it inside Suspense, since it reads the request.
 */
export async function OrganizationLink() {
  const account = await currentAccount();
  if (!account) return null;
  const t = await getTranslations("Shell");
  return <SectionLink section="organization" label={t("organization")} />;
}
