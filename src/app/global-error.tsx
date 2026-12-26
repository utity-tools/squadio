"use client";

import { useSyncExternalStore } from "react";

import { STYLES } from "@/components/shell/last-resort-styles";
import { readThemePreference } from "@/components/theme/theme";
import { digestOf } from "@/lib/errors/digest";

import en from "../../messages/last-resort/en.json";
import es from "../../messages/last-resort/es.json";

const still = () => () => {};

/** English is under `/en`, Spanish has no prefix (src/i18n/routing.ts). */
const inEnglish = () => window.location.pathname.split("/")[1] === "en";

/** The reader's choice; none follows the system, from the styles. */
function chosenTheme() {
  try {
    const preference = readThemePreference(document.cookie);
    return preference === "system" ? undefined : preference;
  } catch {
    // Cookies can be blocked; follow the system then.
    return undefined;
  }
}

/**
 * The last resort, for when the root layout itself fails and no `error.tsx` is above it: it draws the
 * whole document, and takes nothing from the app that may have failed with it: not its frame, its
 * messages, its fonts nor its stylesheet. The address gives the language and the cookie the theme,
 * once in the browser. Its way out is a plain link, which loads the start page anew.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const english = useSyncExternalStore(still, inEnglish, () => false);
  const theme = useSyncExternalStore(still, chosenTheme, () => undefined);
  const t = english ? en : es;
  const reference = digestOf(error);

  return (
    <html lang={english ? "en" : "es"} data-theme={theme} suppressHydrationWarning>
      <head>
        <title>{`${t.title} · Squadio`}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      </head>
      <body>
        <main>
          <div>
            <h1>{t.title}</h1>
            <p>{t.description}</p>
          </div>
          <div className="ways">
            <button type="button" onClick={() => retry()}>
              {t.retry}
            </button>
            <a href={english ? "/en" : "/"}>{t.toStart}</a>
          </div>
          {reference && (
            <p className="reference">
              {t.reference} <span>{reference}</span>
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
