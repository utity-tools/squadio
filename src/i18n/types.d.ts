import type messages from "../../messages/es.json";
import type site from "../../messages/design-system/es.json";
import type { routing } from "./routing";

// Types `useTranslations`, `getTranslations` and the locale from the Spanish messages. The design
// system's site has its own file, which only its layout loads (src/i18n/design-system.ts).
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages & typeof site;
  }
}
