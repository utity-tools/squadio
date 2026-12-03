import { type Page, expect, test } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";
import { expectHydrated } from "./support/hydration";
import { decisionBox } from "./support/scenario-card";

// docs/domain.md, "Choosing a scenario": with rate access, the card's decision box chooses a
// scenario after a dialog, which freezes its rates and locks its team, and unchooses it again. The demo template is
// never chosen, so the first choice makes the visitor's copy, as a first save does (ADR 0011).
// Needs the demo organization (`pnpm db:migrate` and `pnpm db:seed`). Each test has its own browser
// context, so its own copy.
const GUIDE_SCENARIO = "6d656d6f-0000-4000-8000-000000000200";
/** Chosen in the seed: the mobile app's delivery plan. */
const DELIVERY_SCENARIO = "6d656d6f-0000-4000-8000-000000000205";
/** The data platform: its Data Engineer category has no rate. */
const MISSING_RATE_SCENARIO = "6d656d6f-0000-4000-8000-000000000203";

// The scenario's header: name, save state and undo (the app's top bar is the banner).
const banner = (page: Page) => page.getByRole("region", { name: "Datos del escenario" });
const dialog = (page: Page) => page.getByRole("dialog");
const chooseButton = (page: Page) =>
  decisionBox(page).getByRole("button", { name: "Elegir escenario" });
const unchooseButton = (page: Page) =>
  decisionBox(page).getByRole("button", { name: "Quitar la elección" });
const addButton = (page: Page) => page.getByRole("button", { name: "Añadir al equipo…" });

/** Opens a scenario's table, hydrated. */
async function open(page: Page, scenarioId: string, query = "") {
  await page.goto(`/scenarios/${scenarioId}?view=table${query}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectHydrated(banner(page).getByRole("button", { name: "Deshacer" }));
}

test("choosing the guide scenario makes the copy and locks its team", async ({ page, context }) => {
  await open(page, GUIDE_SCENARIO);
  await expect(addButton(page)).toBeVisible();

  await chooseButton(page).click();
  await expect(dialog(page)).toHaveAccessibleName("¿Elegir «Plan A» para Customer portal?");
  // The result that enters, face to face with the project's chosen revision when it has one.
  await expect(dialog(page).getByText("Pasa a ser la elegida")).toBeVisible();
  await expect(dialog(page).getByText("Leyendo su margen…")).toHaveCount(0);
  await expect(dialog(page).getByText("No se ha podido leer su margen.")).toHaveCount(0);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
  await dialog(page).getByRole("button", { name: "Elegir escenario" }).click();

  await expect(page).not.toHaveURL(new RegExp(GUIDE_SCENARIO));
  await expect(dialog(page)).toHaveCount(0);
  expect(await context.cookies()).toContainEqual(expect.objectContaining({ httpOnly: true }));
  // The focus goes to the box on the copy's page, and a status says the choice was made.
  await expect(decisionBox(page)).toHaveAccessibleName(/^Elegido · revisión \d+$/);
  await expect(decisionBox(page)).toBeFocused();
  await expect(unchooseButton(page)).toBeVisible();
  await expect(
    decisionBox(page).getByRole("status").filter({ hasText: "Se ha elegido «Plan A»." }),
  ).toHaveCount(1);
  await expect(addButton(page)).toHaveCount(0);
  await expect(banner(page).getByRole("button", { name: "Deshacer" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );

  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }

  // The choice was saved in the copy.
  const copy = page.url();
  await page.reload();
  expect(page.url()).toBe(copy);
  await expect(decisionBox(page)).toHaveAccessibleName(/^Elegido · revisión \d+$/);
});

test("unchoosing a chosen scenario of the demo, from the keyboard, unlocks its team", async ({
  page,
}) => {
  await open(page, DELIVERY_SCENARIO);
  await expect(addButton(page)).toHaveCount(0);

  await unchooseButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toHaveAccessibleName("¿Quitar la elección de «Delivery plan»?");
  // Not a danger: what stays and what changes, in rows.
  await expect(dialog(page).getByRole("listitem")).toHaveText([
    /^Se conserva/,
    /^Cambia/,
    /^(Cambia|Se conserva)/,
  ]);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
  const confirm = dialog(page).getByRole("button", { name: "Quitar la elección" });
  await confirm.focus();
  await page.keyboard.press("Enter");

  await expect(page).not.toHaveURL(new RegExp(DELIVERY_SCENARIO));
  await expect(decisionBox(page)).toBeFocused();
  await expect(decisionBox(page)).not.toHaveAccessibleName(/^Elegido/);
  await expect(chooseButton(page)).toBeVisible();
  await expect(addButton(page)).toBeVisible();
});

test("a team with a category without a rate cannot be chosen, and says why", async ({ page }) => {
  await open(page, MISSING_RATE_SCENARIO);
  await expect(decisionBox(page)).toHaveAccessibleName("No se puede elegir todavía");
  await expect(decisionBox(page)).toContainText("Falta el coste de Data Engineer.");
  await chooseButton(page).click();
  await expect(dialog(page)).toHaveAccessibleName(/^No se puede elegir «.+»$/);
  await expect(dialog(page)).toContainText("Falta el coste de Data Engineer");
  await expect(dialog(page).getByRole("button", { name: "Elegir escenario" })).toHaveCount(0);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
  await dialog(page).getByRole("button", { name: "Cerrar" }).click();
  await expect(chooseButton(page)).toBeFocused();
});

test("without rate access, nothing is offered", async ({ page }) => {
  await open(page, GUIDE_SCENARIO, "&access=none");
  await expect(addButton(page)).toBeVisible();
  await expect(decisionBox(page)).toHaveAccessibleName("Borrador");
  await expect(chooseButton(page)).toHaveCount(0);
  await expect(unchooseButton(page)).toHaveCount(0);
});
