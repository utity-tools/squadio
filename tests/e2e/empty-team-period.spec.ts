import { type Page, expect, test } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";
import { emptyTheTeam } from "./support/empty-team";

// Needs the demo organization: `pnpm db:migrate` and `pnpm db:seed` (CI does both). Customer portal
// has no planned period, and Plan A's cloud is an undated recurring cost, so without a team it has
// no span to run over (docs/domain.md, rule d).

const rail = (page: Page, name = "Resumen") => page.getByRole("region", { name, exact: true });
/** The team's notices (E-09), over the empty team. */
const notices = (page: Page, name = "Avisos del equipo") => page.getByRole("region", { name });

for (const colorScheme of ["light", "dark"] as const) {
  test(`without a team the notices say how to give the cloud a span, in the ${colorScheme} theme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await emptyTheTeam(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);

    await expect(notices(page).locator("p")).toHaveText(
      "Falta el periodo previsto: los costes recurrentes sin fechas no tienen sobre qué repartirse. Fíjalo en el proyecto o añade a alguien al equipo.",
    );
    await expect(rail(page).getByRole("region", { name: "Margen neto" })).toContainText(
      "Aparece en cuanto haya alguien en el equipo.",
    );
    await expectNoAxeViolations(page);

    if (colorScheme === "light") {
      // The copy's page, in English.
      await page.goto(`/en${new URL(page.url()).pathname}`);
      await expect(notices(page, "Team notices")).toContainText(
        "Set it on the project or add someone to the team.",
      );
    }
  });
}
