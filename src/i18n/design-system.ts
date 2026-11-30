import type { Locale } from "next-intl";
import { createTranslator } from "next-intl";

import type site from "../../messages/design-system/es.json";

export type SiteMessages = typeof site;

/** The words of /design-system. They are apart so no page of the app carries them. */
export async function siteMessages(locale: Locale): Promise<SiteMessages> {
  return (await import(`../../messages/design-system/${locale}.json`)).default;
}

/** For the site's server code: the request's own messages are the app's alone. */
export async function siteTranslator(locale: Locale) {
  return createTranslator({ locale, messages: await siteMessages(locale) });
}
