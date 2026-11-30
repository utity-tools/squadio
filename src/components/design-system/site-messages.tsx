"use client";

import { NextIntlClientProvider, useLocale, useMessages } from "next-intl";
import type { ReactNode } from "react";

import type { SiteMessages } from "@/i18n/design-system";

/** Adds the site's words to the app's, which the page already has and are not sent twice. */
export function WithSiteMessages({
  messages,
  children,
}: {
  messages: SiteMessages;
  children: ReactNode;
}) {
  const locale = useLocale();
  const app = useMessages();
  return (
    <NextIntlClientProvider locale={locale} messages={{ ...app, ...messages }}>
      {children}
    </NextIntlClientProvider>
  );
}
