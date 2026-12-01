import { siteMessages } from "@/i18n/design-system";
import { WithSiteMessages } from "@/components/design-system/site-messages";
import type { ReactNode } from "react";

import { ToastProvider } from "@/components/ui/toast";
import { renderWithIntl } from "./render";

/** Renders a piece of /design-system, with the site's words beside the app's. */
export async function renderSite(ui: ReactNode, locale: "es" | "en" = "es") {
  const messages = await siteMessages(locale);
  return renderWithIntl(
    <ToastProvider>
      <WithSiteMessages messages={messages}>{ui}</WithSiteMessages>
    </ToastProvider>,
    { locale },
  );
}
