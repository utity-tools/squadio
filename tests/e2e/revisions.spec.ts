import { type Page, expect, test } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";
import { expectOnCopy } from "./support/copy";
import { expectHydrated } from "./support/hydration";
import { confirmRevision, revisionDialog } from "./support/revision";
import { chooseAction, saveRevision, scenarioActions } from "./support/scenario-actions";
import { historySteps, historyTimeline, openHistory } from "./support/scenario-card";

// docs/domain.md, "Revisions", and ADR 0013: «Guardar revisión» saves a revision of the scenario
// as the page shows it, once confirmed (the design system's D-05), with rate access only, and the card's «Historial» tab shows every revision
// to everyone, as a timeline (ADR 0017). The demo template is never written, so a visitor's first
// revision makes their copy, as a first save does (ADR 0011). Needs the demo organization
// (`pnpm db:migrate` and `pnpm db:seed`). Each test has its own browser context, so its own copy.

const demoId = (n: number) => `6d656d6f-0000-4000-8000-${String(n).padStart(12, "0")}`;
const GUIDE_SCENARIO = demoId(200);
const DELIVERY_SCENARIO = demoId(205);

const banner = (page: Page) => page.getByRole("region", { name: "Datos del escenario" });
const rail = (page: Page) => page.getByRole("region", { name: "Resumen", exact: true });
const outcome = (page: Page) =>
  banner(page)
    .getByRole("status")
    .filter({ hasText: /Revisión|revisión/ });

const tree = (page: Page) => page.getByRole("application", { name: "Árbol del equipo" });
const node = (page: Page, name: string) =>
  tree(page).getByRole("button", { name: new RegExp(`^${name}\\s*,`) });

async function openScenario(page: Page, scenarioId: string, query = "") {
  await page.goto(`/scenarios/${scenarioId}${query}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectHydrated(banner(page).getByRole("button", { name: "Deshacer" }));
}

/** Removes an assignment with its menu, from the keyboard, as saving.spec.ts does. */
async function remove(page: Page, name: string) {
  await node(page, name).focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");
  const item = menu.getByRole("menuitem", { name: "Quitar del equipo" });
  await expect(menu.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(item).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(node(page, name)).toHaveCount(0);
}

const lines = historySteps;

test("a visitor saves revision 1 of the demo in their copy, and saving again reuses it", async ({
  page,
  context,
}) => {
  await openScenario(page, GUIDE_SCENARIO);
  await openHistory(page);
  await expect(rail(page).getByText("Todavía no hay historial")).toBeVisible();
  await expect(historyTimeline(page)).toHaveCount(0);
  // The empty history offers to save the first one, in its own box.
  await expect(rail(page).getByRole("button", { name: "Guardar revisión" })).toBeVisible();

  await scenarioActions(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Duplicar" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  // The menu moves the focus a moment after the key.
  await expect(page.getByRole("menuitem", { name: "Guardar revisión" })).toBeFocused();
  await page.keyboard.press("Enter");
  // It asks first: the first revision, with the result the page shows and no latest beside it.
  const dialog = revisionDialog(page, 1);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Ahora", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Última", { exact: true })).toHaveCount(0);
  await expectNoAxeViolations(page);
  const confirm = dialog.getByRole("button", { name: "Guardar la revisión 1" });
  await confirm.focus();
  await page.keyboard.press("Enter");

  // The first write made the visitor's copy, and the page moved to it with the revision listed.
  await expectOnCopy(page, GUIDE_SCENARIO);
  expect(await context.cookies()).toContainEqual(expect.objectContaining({ httpOnly: true }));
  await openHistory(page);
  await expect(lines(page)).toHaveCount(1);
  await expect(outcome(page)).toHaveText("Revisión 1 guardada");
  await expect(lines(page).first()).toContainText("visitante guardó la revisión 1");
  await expect(
    lines(page).first().getByRole("link", { name: "revisión 1", exact: true }),
  ).toBeVisible();
  await expect(lines(page).first()).toContainText("Última");

  // Nothing changed since: it says so, and asks nothing.
  await chooseAction(page, "Guardar revisión");
  await expect(outcome(page)).toHaveText("Sin cambios desde la revisión 1");
  await expect(revisionDialog(page)).toHaveCount(0);
  await expect(lines(page)).toHaveCount(1);

  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
});

test("saving right after an edit saves the edit first, and makes revision 2", async ({ page }) => {
  await page.goto(`/scenarios/${GUIDE_SCENARIO}?view=tree`);
  await expectHydrated(node(page, "Project manager"));
  await saveRevision(page, 1);
  await expectOnCopy(page, GUIDE_SCENARIO);
  await openHistory(page);
  await expect(lines(page)).toHaveCount(1);
  await expectHydrated(node(page, "Project manager"));

  // No waiting for the autosave: the revision saves the edit first.
  await remove(page, "Tech lead");
  await chooseAction(page, "Guardar revisión");
  // The latest revision, with its stored margin, next to the one it would make.
  const dialog = revisionDialog(page, 2);
  await expect(dialog.getByText("Última", { exact: true }).locator("..")).toContainText(
    /Revisión 1\d.*€ · [\d,]+\s%/,
  );
  await expect(dialog.getByText("Ahora", { exact: true }).locator("..")).toContainText(
    "Revisión 2",
  );
  await expectNoAxeViolations(page);
  await dialog.getByRole("button", { name: "Guardar la revisión 2" }).click();
  await expect(outcome(page)).toHaveText("Revisión 2 guardada");
  await expect(banner(page).getByText("Guardado")).toBeVisible();
  await expect(lines(page)).toHaveCount(2);
  await expect(lines(page).first()).toContainText("guardó la revisión 2");

  // Revision 2 holds the edit: after a reload the team is still without the tech lead.
  await page.reload();
  await expect(node(page, "Project manager")).toBeVisible();
  await expect(node(page, "Tech lead")).toHaveCount(0);
  await openHistory(page);
  await expect(lines(page)).toHaveCount(2);
});

test("saving the first revision from the empty history moves the focus to the history", async ({
  page,
}) => {
  await openScenario(page, GUIDE_SCENARIO);
  await openHistory(page);
  const start = rail(page).getByRole("button", { name: "Guardar revisión" });
  await expectHydrated(start);
  await start.click();
  await confirmRevision(page, 1);

  // The first write made the visitor's copy: the page moved there, with the revision listed.
  await expectOnCopy(page, GUIDE_SCENARIO);
  await expect(outcome(page)).toHaveText("Revisión 1 guardada");
  await openHistory(page);
  await expect(lines(page)).toHaveCount(1);
  await expect(lines(page).first()).toContainText(/\d\s€ · [\d,]+\s%/);
});

test("without rate access nothing offers to save a revision, and the history is still there", async ({
  page,
}) => {
  await openScenario(page, DELIVERY_SCENARIO, "?access=none");
  await expect(scenarioActions(page)).toHaveCount(0);
  await openHistory(page);
  await expect(lines(page)).toHaveCount(1);
  // Who, why and when only: no figures without rate access.
  await expect(historyTimeline(page)).not.toContainText("€");
  await expectNoAxeViolations(page);
});

test("the demo's history shows the revision made when the delivery plan was chosen", async ({
  page,
}) => {
  await openScenario(page, DELIVERY_SCENARIO);
  await openHistory(page);
  await expect(lines(page)).toHaveCount(1);
  const line = lines(page).first();
  await expect(line).toContainText("visitante eligió el escenario con la revisión 1");
  // The chosen revision, which is also the latest, carries both chips.
  await expect(line.getByText("Elegida", { exact: true })).toHaveAttribute("data-tone", "chosen");
  await expect(line.getByText("Última", { exact: true })).toBeVisible();
  await expect(line.locator("time")).toHaveAttribute("datetime", /T12:00:00\.000Z$/);
  await expectNoAxeViolations(page);
});
