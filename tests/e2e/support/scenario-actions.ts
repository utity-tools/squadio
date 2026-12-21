import { type Page, expect } from "@playwright/test";

import { expectHydrated } from "./hydration";
import { confirmRevision } from "./revision";

// ADR 0019, rule 4: the scenario's secondary actions, «Duplicar» and «Guardar revisión», are in the
// ⋯ menu of its bar, at every width.

/** The bar's ⋯, named after the scenario; none without rate access. */
export const scenarioActions = (page: Page) =>
  page
    .getByRole("region", { name: "Datos del escenario" })
    .getByRole("button", { name: /^Acciones de / });

/** Opens a revision's ⋯, in the same bar, and gives its menu. */
export async function openRevisionActions(page: Page) {
  await expectHydrated(scenarioActions(page));
  await scenarioActions(page).click();
  return page.getByRole("menu", { name: /^Acciones de la revisión / });
}

/** Opens ⋯ and chooses one of its actions. */
export async function chooseAction(page: Page, name: "Duplicar" | "Guardar revisión") {
  await expectHydrated(scenarioActions(page));
  await scenarioActions(page).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
}

/** «Guardar revisión» from ⋯, confirmed: the revision `number`, when given. */
export async function saveRevision(page: Page, number?: number) {
  await chooseAction(page, "Guardar revisión");
  await confirmRevision(page, number);
}
