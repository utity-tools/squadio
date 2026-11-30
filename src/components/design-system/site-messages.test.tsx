import { screen } from "@testing-library/react";
import { useTranslations } from "next-intl";
import { describe, expect, it } from "vitest";

import { siteMessages, siteTranslator } from "@/i18n/design-system";
import { renderWithIntl } from "@/test/render";

import { WithSiteMessages } from "./site-messages";

function Words() {
  const site = useTranslations("DesignSystem");
  const app = useTranslations("Theme");
  return (
    <p>
      {site("name")} · {app("dark")}
    </p>
  );
}

describe("the site's messages", () => {
  it.each([
    ["es", "Sistema de diseño · Oscuro"],
    ["en", "Design system · Dark"],
  ] as const)("are added to the app's in %s", async (locale, words) => {
    renderWithIntl(
      <WithSiteMessages messages={await siteMessages(locale)}>
        <Words />
      </WithSiteMessages>,
      { locale },
    );

    expect(screen.getByText(words)).toBeVisible();
  });

  it("translate the server's own words", async () => {
    const t = await siteTranslator("en");

    expect(t("DesignSystem.name")).toBe("Design system");
  });
});
