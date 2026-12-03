import type { Page } from "@playwright/test";

import { copyId } from "@/lib/visitors/copy-id";

import { expectNoAxeViolations } from "./support/axe";
import { expectHydrated } from "./support/hydration";
import { expect, test } from "./support/signed-in";

// docs/domain.md, "Comparing scenarios": the demo's Customer portal holds Plan A and Plan B, and a
// visitor ticks them on the project's page to see them side by side. Read-only, so the demo stays
// as it is. Needs the demo organization.

const demoId = (n: number) => `6d656d6f-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PORTAL = demoId(100);
const RETAINER = demoId(101);
const PLAN_A = demoId(200);
const PLAN_B = demoId(201);
const OTHER_PROJECT_SCENARIO = demoId(202);
const MONEY = /Cents\\*"\s*:/;

const compareUrl = (...ids: string[]) =>
  `/projects/${PORTAL}/compare?${ids.map((id) => `s=${id}`).join("&")}`;

/** Ticks Plan A and Plan B and compares them, with the keyboard only. */
async function pickBoth(page: Page) {
  const scenarios = page.getByRole("region", { name: "Escenarios" });
  for (const name of ["Plan A", "Plan B"]) {
    await scenarios.getByRole("checkbox", { name: `Comparar ${name}` }).focus();
    await page.keyboard.press("Space");
  }
  await page.getByRole("button", { name: "Comparar" }).focus();
  await page.keyboard.press("Enter");
}

test("ticking two scenarios with the keyboard compares them, the first picked as the baseline", async ({
  page,
}) => {
  await page.goto(`/projects/${PORTAL}`);
  await pickBoth(page);

  await expect(page).toHaveURL(compareUrl(PLAN_A, PLAN_B));
  await expect(
    page.getByRole("heading", { level: 1, name: "Comparar escenarios de Customer portal" }),
  ).toBeVisible();
  await expect(page).toHaveTitle("Comparar escenarios · Squadio");
  const table = page.getByRole("table", { name: "Comparación" });
  await expect(table.getByRole("columnheader")).toHaveText([
    "Línea",
    /^Referencia.*Plan A/,
    /^Frente a Plan A.*Plan B/,
  ]);
  // A fixed price: the effective rate leads each head (docs/domain.md, "What it shows first").
  await expect(table.getByRole("columnheader").nth(2)).toContainText("Tarifa efectiva");
  // Below, only what changes: revenue does not move, so it folds until every line is asked for.
  const revenue = table.getByRole("row", { name: /^Ingresos/ });
  await expect(revenue).toHaveCount(0);
  const every = page.getByRole("radio", { name: "Todo" });
  await expectHydrated(every);
  // The arrow moves focus to «Todo»; Space chooses it.
  await page.getByRole("radio", { name: "Solo lo que cambia" }).press("ArrowRight");
  await expect(every).toBeFocused();
  await every.press("Space");
  await expect(every).toBeChecked();
  await expect(revenue).toContainText("Sin cambio");
  await expect(page.getByText("Todas las líneas")).toBeVisible();
  const people = table
    .getByRole("rowgroup")
    .filter({ has: page.getByRole("rowheader", { name: "Personas", exact: true }) });
  await expect(people).toContainText("Entra");
  // Each column leads to its scenario's editor; the trail leads back to the project.
  await expect(table.getByRole("link", { name: "Abrir Plan B" })).toHaveAttribute(
    "href",
    `/scenarios/${PLAN_B}`,
  );
  // From lg the trail sits above the page, not in a top bar (ADR 0017).
  const trail = page.getByRole("navigation", { name: "Ruta de navegación" });
  await expect(trail.getByRole("link", { name: "Customer portal" })).toHaveAttribute(
    "href",
    `/projects/${PORTAL}`,
  );

  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
});

test("choosing a column from the keyboard makes the copy and says the column is chosen", async ({
  page,
}) => {
  await page.goto(compareUrl(PLAN_A, PLAN_B));
  const table = page.getByRole("table", { name: "Comparación" });
  const choose = table.getByRole("button", { name: "Elegir Plan B" });
  await expectHydrated(choose);
  // «Elegir» sits next to «Abrir»: the column still opens its scenario.
  await expect(table.getByRole("link", { name: "Abrir Plan B" })).toBeVisible();
  await choose.focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("¿Elegir «Plan B» para Customer portal?");
  // Nothing is chosen in the demo: only the column that enters, with its net margin.
  await expect(dialog.getByText("Pasa a ser la elegida")).toBeVisible();
  await expect(dialog.getByText("Deja de ser la elegida")).toHaveCount(0);
  await expect(dialog).toContainText("€");
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
  await dialog.getByRole("button", { name: "Elegir escenario" }).press("Enter");

  // The first choice makes the visitor's copy, whose comparison the page moves to.
  await expect(page).not.toHaveURL(new RegExp(PORTAL));
  await expect(dialog).toHaveCount(0);
  const chosen = page.locator("main:visible").getByRole("columnheader", { name: "Plan B" });
  await expect(chosen).toContainText(/^Referencia.*Plan B.*Elegido/);
  await expect(chosen).toBeFocused();
  await expect(
    page.locator("main:visible").getByRole("status").filter({ hasText: "Se ha elegido «Plan B»." }),
  ).toHaveCount(1);
  // A chosen column only opens; the other one may be chosen instead.
  await expect(chosen.getByRole("button", { name: /^Elegir/ })).toHaveCount(0);
  await expect(
    page.locator("main:visible").getByRole("button", { name: "Elegir Plan A" }),
  ).toBeVisible();
  await expectNoAxeViolations(page);
});

test("without rate access it compares teams and hours, never money", async ({ page }) => {
  await page.goto(`/projects/${PORTAL}?access=none`);
  const response = page.waitForResponse((r) => r.url().includes("/compare?"));
  await pickBoth(page);

  await expect(page).toHaveURL(`${compareUrl(PLAN_A, PLAN_B)}&access=none`);
  const table = page.getByRole("table", { name: "Comparación" });
  await expect(table.getByRole("rowheader", { name: "Personas" })).toBeVisible();
  await expect(table.getByRole("rowheader", { name: "Resultado" })).toHaveCount(0);
  await expect(page.getByRole("main")).not.toContainText(/€|Margen|Tarifa|Pendiente/);
  expect(await (await response).text()).not.toMatch(MONEY);
  await expect(table.getByRole("link", { name: "Abrir Plan A" })).toHaveAttribute(
    "href",
    `/scenarios/${PLAN_A}?access=none`,
  );
  // Choosing freezes money: nothing is offered (ADR 0005).
  await expect(table.getByRole("button", { name: /^Elegir/ })).toHaveCount(0);
  await expectNoAxeViolations(page);
});

test("on a phone the table scrolls sideways, and the keyboard reaches it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(compareUrl(PLAN_A, PLAN_B));
  const every = page.getByRole("radio", { name: "Todo" });
  await expectHydrated(every);
  await every.click();

  const scroller = page.getByRole("region", { name: "Comparación" });
  await scroller.focus();
  await expect(scroller).toBeFocused();
  const overflows = await scroller.evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(overflows).toBe(true);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  // The line names stay in view while the columns scroll.
  await expect(scroller.getByRole("rowheader", { name: "Coste total" })).toBeInViewport();
  await expectNoAxeViolations(page);
});

test("asks for two or three scenarios when the link names one", async ({ page }) => {
  await page.goto(compareUrl(PLAN_A));

  await expect(page.getByRole("heading", { name: "Elige dos o tres escenarios" })).toBeVisible();
  await page.getByRole("link", { name: "Volver a Customer portal" }).click();
  await expect(page).toHaveURL(`/projects/${PORTAL}`);
});

for (const [what, url] of [
  ["a scenario of another project", compareUrl(PLAN_A, OTHER_PROJECT_SCENARIO)],
  ["the wrong project", `/projects/${RETAINER}/compare?s=${PLAN_A}&s=${PLAN_B}`],
  ["a project id that is not a UUID", `/projects/portal/compare?s=${PLAN_A}&s=${PLAN_B}`],
] as const) {
  test(`${what} shows the not-found page, kept out of search engines`, async ({ page }) => {
    // As on the project's page, the skeleton has streamed by the time the comparison turns out
    // missing, so the status stays 200 (Next.js, not-found.js); the noindex tag keeps it out.
    await page.goto(url);

    await expect(
      page.getByRole("heading", { level: 1, name: "No encontramos esta página" }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"][content="noindex"]').first()).toBeAttached();
  });
}

test("a member marks scenarios in a bar that counts them, and unmarks them", async ({
  page,
  signInAs,
}) => {
  const { organizationId } = await signInAs("member");
  await page.goto(`/projects/${copyId(PORTAL, organizationId)}`);
  const scenarios = page.getByRole("region", { name: "Escenarios" });
  const tick = (name: string) => scenarios.getByRole("checkbox", { name: `Comparar ${name}` });
  const send = scenarios.getByRole("button", { name: "Comparar", exact: true });
  await expectHydrated(tick("Plan A"));
  await expect(scenarios.getByText("Marca dos o tres escenarios")).toBeVisible();
  await expect(send).toHaveCount(0);

  await tick("Plan B").check();
  await expect(scenarios.getByText("1 marcado: marca otro para comparar.")).toBeVisible();
  // Marked unavailable, and Enter in a tick sends nothing either.
  await expect(send).toHaveAttribute("aria-disabled", "true");
  await tick("Plan B").press("Enter");
  await expect(page).not.toHaveURL(/compare/);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
  // The bar's two buttons keep one line, on a phone too, where they share its width.
  const unmark = scenarios.getByRole("button", { name: "Desmarcar" });
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const [first, second] = [(await unmark.boundingBox())!, (await send.boundingBox())!];
    expect(Math.abs(first.y - second.y)).toBeLessThan(2);
    if (width === 390) expect(Math.abs(first.width - second.width)).toBeLessThan(2);
  }
  await unmark.press("Enter");
  await expect(tick("Plan A")).toBeFocused();
  await expect(send).toHaveCount(0);

  await tick("Plan A").press("Space");
  await tick("Plan B").press("Space");
  await send.press("Enter");
  await expect(page.getByRole("table", { name: "Comparación" })).toBeVisible();
});

test("with three marked the others wait", async ({ page, signInAs }) => {
  const { organizationId } = await signInAs("member");
  const project = `/projects/${copyId(PORTAL, organizationId)}`;
  await page.goto(project);
  for (const copy of ["Plan A (copia)", "Plan A (copia 2)"]) {
    const duplicate = page.getByRole("button", { name: "Duplicar Plan A", exact: true });
    await expectHydrated(duplicate);
    await duplicate.click();
    await expect(page.getByRole("heading", { level: 1, name: copy })).toBeVisible();
    await page.goto(project);
  }
  const ticks = page.getByRole("region", { name: "Escenarios" }).getByRole("checkbox");
  await expect(ticks).toHaveCount(4);
  await expectHydrated(ticks.first());
  for (const at of [1, 2, 3]) await ticks.nth(at).check();
  await expect(ticks.first()).toBeDisabled();
  await expect(page.getByText("3 marcados, el máximo.")).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "Desmarcar" }).click();
  await expect(ticks.first()).toBeFocused();
});
