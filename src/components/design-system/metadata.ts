import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

import { siteTranslator } from "@/i18n/design-system";
import type { PageSlug } from "@/lib/design-system/site-index";

/** A page's title and description. */
export async function siteMetadata(slug?: PageSlug): Promise<Metadata> {
  const t = await siteTranslator(await getLocale());
  return {
    title: slug
      ? t("DesignSystem.metaTitle", { page: t(`DesignSystem.pages.${slug}.title`) })
      : t("DesignSystem.name"),
    description: t(slug ? `DesignSystem.pages.${slug}.intro` : "DesignSystem.home.lead"),
  };
}
