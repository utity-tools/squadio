import type { Page } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";
import { expectOnCopy } from "./support/copy";
import { expectHydrated } from "./support/hydration";
import { expect, test } from "./support/signed-in";

// Starting an organization in one form (ADR 0012, ADR 0017): an account without one chooses how,
// and lands where that way goes on. Needs the demo organization.
const GUIDE_SCENARIO = "6d656d6f-0000-4000-8000-000000000200";

const nameField = (page: Page) => page.getByRole("textbox", { name: "Nombre de la organización" });
const way = (page: Page, name: string) => page.getByRole("radio", { name });
const submit = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const firstSteps = (page: Page) => page.getByRole("region", { name: "Primeros pasos" });

async function openForm(page: Page) {
  await page.goto("/organization");
  await expect(
    page.getByRole("heading", { level: 1, name: "Empieza tu organización" }),
  ).toBeVisible();
  await expectHydrated(nameField(page));
}

test("from a spreadsheet, the default, it leads to the import", async ({
  page,
  signInAsNewcomer,
}) => {
  await signInAsNewcomer();
  await openForm(page);
  await expect(way(page, "Con tus cambios en la demo")).toHaveCount(0);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
  await nameField(page).fill("Synthetic Consulting");
  await submit(page, "Crear e importar").click();
  await expect(page).toHaveURL(/\/import$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("empty, from the keyboard, it leads to Inicio and its first steps", async ({
  page,
  signInAsNewcomer,
}) => {
  await signInAsNewcomer();
  await openForm(page);
  await nameField(page).focus();
  await page.keyboard.type("Synthetic Consulting");
  await page.keyboard.press("Tab");
  await expect(way(page, "Desde una hoja de cálculo")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(way(page, "Vacía")).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(submit(page, "Crear organización")).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/home$/);
  await expect(firstSteps(page)).toContainText("0 de 4");
  // Pages prefetched without an organization are gone: the section opens, not the form again.
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Proyectos", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByRole("heading", { level: 1, name: "Proyectos" })).toBeVisible();
});

test("a blank name is refused, and what was chosen stays", async ({ page, signInAsNewcomer }) => {
  await signInAsNewcomer();
  await openForm(page);
  await way(page, "Vacía").check();
  await submit(page, "Crear organización").click();

  await expect(page.getByText("Escribe un nombre para la organización.")).toBeVisible();
  await expect(nameField(page)).toHaveAttribute("aria-invalid", "true");
  await expect(way(page, "Vacía")).toBeChecked();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
  await nameField(page).fill("Synthetic Consulting");
  await submit(page, "Crear organización").click();
  await expect(page).toHaveURL(/\/home$/);
});

test("with the demo's changes, a blank name takes the example's, under /en too", async ({
  page,
  signInAsNewcomer,
}) => {
  // A visitor's edit makes the copy; then the visitor signs in.
  await page.goto(`/scenarios/${GUIDE_SCENARIO}?view=tree`);
  const lead = page
    .getByRole("application", { name: "Árbol del equipo" })
    .getByRole("button", { name: /^Tech lead\s*,/ });
  await expect(lead).toBeVisible();
  await expectHydrated(lead);
  await lead.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("menuitem", { name: "Quitar del equipo" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(lead).toHaveCount(0);
  await expectOnCopy(page, GUIDE_SCENARIO);

  await signInAsNewcomer();
  await page.goto("/en/organization");
  const adopt = page.getByRole("radio", { name: "With your changes to the demo" });
  await expectHydrated(adopt);
  await expect(adopt).not.toBeChecked();
  await adopt.check();
  await expectNoAxeViolations(page);
  await submit(page, "Create with the example").click();

  await expect(page).toHaveURL(/\/en\/home$/);
  await expect(
    page.getByRole("button", { name: /Squadio example/ }).filter({ visible: true }),
  ).toBeVisible();
});

test("deleting the account waits folded, and opens from the keyboard", async ({
  page,
  signInAsNewcomer,
}) => {
  await signInAsNewcomer();
  await openForm(page);
  const open = page.getByRole("button", { name: "Borrar tu cuenta…" });
  await expect(open).toBeHidden();
  await page.getByText("¿No vas a seguir? Borrar tu cuenta").focus();
  await page.keyboard.press("Enter");
  await expect(open).toBeVisible();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
  await open.click();
  await expect(page.getByRole("alertdialog", { name: "¿Borrar tu cuenta?" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
});
