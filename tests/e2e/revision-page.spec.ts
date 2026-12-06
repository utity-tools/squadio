import { type Page, expect, test } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";
import { expectOnCopy } from "./support/copy";
import { expectHydrated } from "./support/hydration";
import { confirmRevision } from "./support/revision";
import {
  historySteps,
  historyTimeline,
  openHistory,
  revisionDecision,
} from "./support/scenario-card";

// docs/domain.md, "Sharing a revision", and ADR 0013 with its amendment of 2026-11-23: a revision's
// page shows it read only, as stored; with rate access its result, without it no money; and when
// the scenario has a newer revision it says so and links to it. Visitors open the demo's
// revisions and their copy's. Needs the demo organization (`pnpm db:migrate` and `pnpm db:seed`).
// Each test has its own browser context, so its own copy.

const demoId = (n: number) => `6d656d6f-0000-4000-8000-${String(n).padStart(12, "0")}`;
const GUIDE_SCENARIO = demoId(200);
const DELIVERY_SCENARIO = demoId(205);
const DELIVERY_REVISION = demoId(500);

const details = (page: Page) => page.getByRole("region", { name: "Datos del escenario" });
const rail = (page: Page) => page.getByRole("complementary", { name: "Resumen" });
const team = (page: Page) => page.getByRole("main", { name: "Equipo" });
const saveButton = (page: Page) =>
  details(page).getByRole("button", { name: /^Guardar revisión$|^Guardando revisión…$/ });
const outcome = (page: Page) =>
  details(page)
    .getByRole("status")
    .filter({ hasText: /Revisión|revisión/ });
/** The card's decision box, and the bar's link: both say a newer revision exists. */
const newer = (page: Page) =>
  revisionDecision(page).filter({ hasText: "Este escenario tiene una revisión más nueva." });
const newerInBar = (page: Page) => details(page).getByRole("link", { name: /^Más nueva/ });
/** The team's other view: the page opens on the tree. */
const openTable = async (page: Page) => {
  const option = team(page).getByRole("radio", { name: "Tabla" });
  await expectHydrated(option);
  await option.click();
};
const teamTree = (page: Page) => team(page).getByRole("application", { name: "Árbol del equipo" });

async function expectAccessible(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
}

test("the demo's revision opens from the scenario's history, read only, with its result", async ({
  page,
}) => {
  await page.goto(`/scenarios/${DELIVERY_SCENARIO}`);
  await openHistory(page);
  const link = historyTimeline(page).getByRole("link", { name: "revisión 1", exact: true });
  await expectHydrated(link);
  await link.focus();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(new RegExp(`/revisions/${DELIVERY_REVISION}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Delivery plan · Revisión 1");
  await expect(rail(page).getByTestId("revision-meta")).toContainText("visitante");
  await expect(rail(page).getByTestId("revision-meta")).toContainText("elegida");
  await expect(revisionDecision(page)).toHaveAccessibleName("Revisión 1 · la elegida");
  await expect(newer(page)).toHaveCount(0);
  await expect(newerInBar(page)).toHaveCount(0);
  // Both views, with nothing to edit in either.
  await expect(teamTree(page)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Añadir al equipo/ })).toHaveCount(0);
  await expectAccessible(page);
  await openTable(page);
  await expect(team(page).getByRole("treegrid")).toBeVisible();
  await expect(team(page).getByRole("button", { name: /^Acciones de/ })).toHaveCount(0);
  await expect(rail(page)).toContainText("€");
  // The card's tab names the result, so its heading is heard only.
  await expect(rail(page).getByRole("heading", { level: 2, name: "Resultado" })).toHaveClass(
    /\bsr-only\b/,
  );
  await expect(page.getByRole("button", { name: "Guardar revisión" })).toHaveCount(0);
  await expectAccessible(page);

  // The card's history marks this revision.
  await openHistory(page);
  await expect(historySteps(page).filter({ hasText: "Esta" })).toHaveCount(1);
  await expect(historyTimeline(page).locator('[aria-current="page"]')).toHaveText("revisión 1");
  await expectAccessible(page);

  await details(page).getByRole("link", { name: "Abrir el escenario" }).click();
  await expect(page).toHaveURL(new RegExp(`/scenarios/${DELIVERY_SCENARIO}$`));
});

test("without rate access the revision shows its team and hours, and no money", async ({
  page,
}) => {
  await page.goto(`/revisions/${DELIVERY_REVISION}?access=none`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Delivery plan · Revisión 1");
  await expect(teamTree(page)).toBeVisible();
  await expect(rail(page)).toContainText("h");
  await expect(page.locator("body")).not.toContainText("€");
  await expect(details(page).getByRole("link", { name: "Abrir el escenario" })).toHaveAttribute(
    "href",
    /\?access=none$/,
  );
  await expectNoAxeViolations(page);
});

test("an older revision says a newer one exists and links to it", async ({ page }) => {
  await page.goto(`/scenarios/${GUIDE_SCENARIO}`);
  await expectHydrated(saveButton(page));
  await confirmRevision(page, saveButton(page), 1);
  await expectOnCopy(page, GUIDE_SCENARIO);
  await expect(outcome(page)).toHaveText("Revisión 1 guardada");
  const copy = new URL(page.url()).pathname;

  await openHistory(page);
  const first = historyTimeline(page).getByRole("link", { name: "revisión 1", exact: true });
  const firstHref = await first.getAttribute("href");
  await first.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Plan A · Revisión 1");
  await expect(newer(page)).toHaveCount(0);
  await expect(rail(page).getByTestId("revision-meta")).toContainText("visitante");
  await expect(rail(page).getByTestId("revision-meta")).toContainText("guardada");
  await expectNoAxeViolations(page);

  // Revision 2: the team changes, so the latest is no longer revision 1.
  await page.goto(`${copy}?view=tree`);
  await expectHydrated(saveButton(page));
  const tree = page.getByRole("application", { name: "Árbol del equipo" });
  await tree.getByRole("button", { name: /^Tech lead\s*,/ }).focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");
  const removeItem = menu.getByRole("menuitem", { name: "Quitar del equipo" });
  await expect(menu.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(removeItem).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(tree.getByRole("button", { name: /^Tech lead\s*,/ })).toHaveCount(0);
  await confirmRevision(page, saveButton(page), 2);
  await expect(outcome(page)).toHaveText("Revisión 2 guardada");

  await page.goto(firstHref ?? "/");
  await expect(revisionDecision(page)).toHaveAccessibleName("Revisión 1 · solo lectura");
  await expect(newer(page)).toContainText("Ver la revisión 2");
  // Revision 1 keeps the team it stored.
  await expect(teamTree(page)).toContainText("Tech lead");
  // With the panel hidden, the bar still leads to it.
  await page.getByRole("button", { name: "Ocultar el panel" }).click();
  await expect(rail(page)).toBeHidden();
  await expect(newerInBar(page)).toHaveAttribute("href", /\/revisions\/[0-9a-f-]{36}$/);
  await page.getByRole("button", { name: "Mostrar el panel" }).click();
  await expectAccessible(page);

  const latest = newer(page).getByRole("link", { name: "Ver la revisión 2" });
  await latest.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Plan A · Revisión 2");
  await expect(newer(page)).toHaveCount(0);
  await expect(teamTree(page)).toContainText("DevOps engineer");
  await expect(teamTree(page)).not.toContainText("Tech lead");
});

test("the revision reads on a phone, its table first and its card below", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(`/revisions/${DELIVERY_REVISION}`);
  await expect(team(page).getByRole("treegrid")).toBeVisible();
  // The bar leads back to the scenario.
  const bar = page.getByRole("banner");
  await expect(
    bar.getByRole("navigation", { name: "Ruta de navegación" }).getByRole("link"),
  ).toHaveAttribute("href", `/scenarios/${DELIVERY_SCENARIO}`);
  expect((await bar.boundingBox())?.height).toBe(56);
  await expect(rail(page).getByRole("tab", { name: "Resultado" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  await expectAccessible(page);
});

test("a visitor with a copy who opens the demo's revision is led to their copy of it", async ({
  page,
}) => {
  await page.goto(`/scenarios/${GUIDE_SCENARIO}`);
  await expectHydrated(saveButton(page));
  await confirmRevision(page, saveButton(page), 1);
  await expectOnCopy(page, GUIDE_SCENARIO);

  await page.goto(`/revisions/${DELIVERY_REVISION}`);
  await expect(page).not.toHaveURL(new RegExp(DELIVERY_REVISION));
  await expect(page).toHaveURL(/\/revisions\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Delivery plan · Revisión 1");
});

test("an unknown revision is not found", async ({ page }) => {
  await page.goto(`/revisions/${demoId(599)}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "No encontramos esta página" }),
  ).toBeVisible();
});
