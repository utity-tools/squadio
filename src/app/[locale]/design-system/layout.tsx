import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

import { WithSiteMessages } from "@/components/design-system/site-messages";
import { SiteShell } from "@/components/design-system/site-shell";
import { siteMessages } from "@/i18n/design-system";

// Search engines stay out until the site covers the whole app.
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The design system's site: static pages, no data, with words of its own. */
export default async function DesignSystemLayout({
  children,
}: LayoutProps<"/[locale]/design-system">) {
  return (
    <WithSiteMessages messages={await siteMessages(await getLocale())}>
      <SiteShell>{children}</SiteShell>
    </WithSiteMessages>
  );
}
