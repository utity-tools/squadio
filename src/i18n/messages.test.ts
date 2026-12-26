import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import siteEn from "../../messages/design-system/en.json";
import siteEs from "../../messages/design-system/es.json";
import lastEn from "../../messages/last-resort/en.json";
import lastEs from "../../messages/last-resort/es.json";
import en from "../../messages/en.json";
import es from "../../messages/es.json";
import { routing } from "./routing";

/** Every leaf key of a message tree, as dotted paths. */
function keys(tree: object, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "object" && value !== null
      ? keys(value as object, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

describe("messages", () => {
  it("serves Spanish and English, Spanish by default", () => {
    expect(routing.locales).toEqual(["es", "en"]);
    expect(routing.defaultLocale).toBe("es");
  });

  it.each([
    ["the app", en, es],
    ["the design system's site", siteEn, siteEs],
    ["the last resort", lastEn, lastEs],
  ])("translates the same keys in Spanish and English in %s", (_, english, spanish) => {
    expect(keys(english).sort()).toEqual(keys(spanish).sort());
  });

  it("keeps the site's words out of the app's, which every page loads", () => {
    expect(Object.keys(siteEs)).toEqual(["DesignSystem"]);
    expect(Object.keys(es)).not.toContain("DesignSystem");
  });

  // The types cannot tell them apart: elsewhere the key would compile and its words be missing.
  it("uses the site's words in the site alone", () => {
    const src = path.join(__dirname, "..");
    const users = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file) && !/[\\/]design-system[\\/]/.test(file))
      .filter((file) => !/^i18n[\\/](design-system|messages\.test)\.ts$/.test(file))
      .filter((file) => /["'`]DesignSystem/.test(readFileSync(path.join(src, file), "utf8")));
    expect(users).toEqual([]);
  });

  it("leaves no message empty", () => {
    for (const [locale, messages] of Object.entries({ en, es, siteEn, siteEs })) {
      const flat = keys(messages).map((key) =>
        key
          .split(".")
          .reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], messages),
      );
      expect(
        flat.every((value) => typeof value === "string" && value.trim() !== ""),
        locale,
      ).toBe(true);
    }
  });

  // "No se ha podido… Vuelve a intentarlo." and "… could not be… Try again.": neither blames
  // anyone, and no error speaks as "we".
  it("tells what failed in one voice", () => {
    expect(JSON.stringify([es, siteEs])).not.toMatch(
      /nténtalo de nuevo|pudimos|hemos podido|No podemos/,
    );
    // A missing page is an answer, not a failure: "We couldn't find this page" stays.
    expect(JSON.stringify([en, siteEn])).not.toMatch(
      /[Ww]e (?:can't|cannot|couldn't (?!find))|Please try/,
    );
  });
});
