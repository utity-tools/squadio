import { type Page, expect, test } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";

// The project page: board 06's header, the organization's categories and costs with rate access,
// and the project's scenarios leading to the editor. A visitor, as here, reads the demo and writes
// nothing: adding a category or a scenario is for a signed-in member, whom E2E never is. Needs the
// demo organization.

const demoId = (n: number) => `6d656d6f-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PORTAL = demoId(100);
const RETAINER = demoId(101);
const TOOLING = demoId(102);
const MOBILE = demoId(103);
const GUIDE_SCENARIO = demoId(200);

const scenarios = (page: Page) => page.getByRole("region", { name: "Escenarios" });
const rows = (page: Page) => scenarios(page).getByRole("list").getByRole("listitem");
const costsFold = (page: Page) =>
  page.locator("summary").filter({
    has: page.getByRole("heading", { name: /^(Categorías y costes|Categories and costs)$/ }),
  });
const MONEY = /Cents\\*"\s*:/;

test("the projects list leads to a project's page, under Proyectos in the trail", async ({
  page,
}) => {
  await page.goto("/projects");
  await page
    .getByRole("list", { name: "Proyectos" })
    .getByRole("link", { name: "Customer portal" })
    .click();

  await expect(page).toHaveURL(`/projects/${PORTAL}`);
  await expect(page.getByRole("heading", { level: 1, name: "Customer portal" })).toBeVisible();
  // With room, the page bar holds the whole trail above the title (ADR 0019).
  const trail = page.getByRole("main").getByRole("navigation", { name: "Ruta de navegación" });
  const title = page.getByRole("heading", { level: 1, name: "Customer portal" });
  expect((await trail.boundingBox())!.y).toBeLessThan((await title.boundingBox())!.y);
  await expect(trail.getByRole("link", { name: "Proyectos" })).toHaveAttribute("href", "/projects");
  await expect(trail.getByText("Customer portal")).toHaveAttribute("aria-current", "page");
  // Inside Proyectos, not its page: the section is current, not the page.
  await expect(
    page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Proyectos" }),
  ).toHaveAttribute("aria-current", "true");
  await expect(page).toHaveTitle("Customer portal · Squadio");
});

test("names the client, the pricing model and the price, and offers no edits", async ({ page }) => {
  await page.goto(`/projects/${PORTAL}`);

  const main = page.getByRole("main");
  await expect(main).toContainText("Demo Client");
  await expect(main.getByText("Precio cerrado", { exact: true })).toBeVisible();
  await expect(main).toContainText(/200\.000\s€/);
  await expect(main).not.toContainText(/Editar proyecto|Crear escenario|Añadir categoría/);
  await expect(main.getByRole("button", { name: /Editar/ })).toHaveCount(0);
});

test("shows the organization's categories with their costs, read only", async ({ page }) => {
  await page.goto(`/projects/${PORTAL}`);

  const costs = page.getByRole("table", { name: "Categorías y costes" });
  await expect(page.getByText("6 categorías", { exact: true })).toBeVisible();
  await expect(page.getByText("1 pendiente", { exact: true })).toBeVisible();
  await expect(costs).toBeHidden();
  // Folded under its title (ADR 0017); the keyboard opens it.
  await costsFold(page).focus();
  await page.keyboard.press("Enter");
  await expect(costs.getByRole("columnheader")).toHaveText([
    /Categoría/,
    /Coste completo/,
    /Coste por hora/,
    /Tarifa de venta/,
  ]);
  const devOps = costs.getByRole("row", { name: /DevOps Engineer/ });
  await expect(devOps).toContainText(/68\.500\s€/);
  await expect(devOps).toContainText(/44,19\s€\/h/);
  await expect(devOps).toContainText(/62,00\s€\/h/);
  await expect(devOps).toContainText("Completa");
  // The demo's two DevOps engineers: their category's cost may reveal a salary (rule j).
  await expect(devOps).toContainText("Su coste puede revelar un salario");
  // The pending one says what it misses in one cell, never a 0 (I-06).
  await expect(
    costs.getByRole("cell", { name: "Falta el coste y la tarifa de venta" }),
  ).toHaveCount(1);
  await expect(page.getByRole("main")).toContainText("solo hace falta para comparar");
});

test("lists the project's scenarios, each leading to the editor", async ({ page }) => {
  await page.goto(`/projects/${PORTAL}`);

  // None chosen and two drafts: one row each, and what to do (docs/domain.md, "The project page").
  await expect(scenarios(page)).toContainText("Hay 2 escenarios: compáralos y elige uno.");
  await expect(rows(page)).toHaveCount(2);
  const planA = rows(page).filter({ hasText: "Plan A" });
  await expect(planA).toContainText("Borrador");
  await expect(planA).toContainText(/2379,92\sh efectivas/);
  await expect(planA.getByRole("checkbox", { name: "Comparar Plan A" })).toBeVisible();
  await expect(planA.getByRole("button", { name: "Duplicar Plan A" })).toBeVisible();
  await expect(planA.getByRole("link", { name: "Abrir Plan A" })).toBeVisible();
  await scenarios(page).getByRole("link", { name: "Plan A", exact: true }).click();

  await expect(page).toHaveURL(`/scenarios/${GUIDE_SCENARIO}`);
  await expect(page.getByRole("heading", { level: 1, name: "Plan A" })).toBeVisible();
});

test("puts the chosen scenario first, its alternative under it, and says what each project misses", async ({
  page,
}) => {
  await page.goto(`/projects/${MOBILE}`);
  await expect(rows(page)).toHaveCount(2);
  const [chosen, alternative] = [rows(page).first(), rows(page).nth(1)];
  await expect(chosen.getByRole("link", { name: "Delivery plan", exact: true })).toBeVisible();
  await expect(chosen.getByText("Elegido · rev. 1", { exact: true })).toBeVisible();
  // The demo's alternative of it hangs from it and says which revision it came from.
  await expect(alternative).toHaveAttribute("data-hangs", "true");
  await expect(alternative.getByText("Alternativa", { exact: true })).toBeVisible();
  await expect(alternative).toContainText("desde la revisión 1");
  await expect(alternative.getByRole("link", { name: "revisión 1" })).toBeVisible();

  // The only scenario, as a row of its own.
  await page.goto(`/projects/${TOOLING}`);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).getByText("Borrador", { exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByText("Falta el precio").first()).toBeVisible();

  await page.goto(`/projects/${RETAINER}`);
  await expect(page.getByRole("main")).toContainText(/Tope de 50\.000\s€/);
  await expect(
    page.getByRole("main").getByText("Tiempo y materiales", { exact: true }),
  ).toBeVisible();
});

test("without rate access shows the project and its scenarios, and no money", async ({ page }) => {
  const response = await page.goto(`/projects/${PORTAL}?access=none`);

  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByRole("button", { name: /Duplicar/ })).toHaveCount(0);
  // What the query takes away stays away on the next page.
  await expect(scenarios(page).getByRole("link", { name: "Plan A", exact: true })).toHaveAttribute(
    "href",
    `/scenarios/${GUIDE_SCENARIO}?access=none`,
  );
  await expect(page.getByRole("main")).not.toContainText(/€|\d\s?%|Pendiente|Falta/);
  expect((await response?.text()) ?? "").not.toMatch(MONEY);
});

test("says what happened on the project, in its own column, with or without rate access", async ({
  page,
}) => {
  for (const access of ["", "?access=none"]) {
    await page.goto(`/projects/${MOBILE}${access}`);
    const activity = page.getByRole("list", { name: "Actividad" });
    await expect(activity.getByRole("listitem")).toHaveText([
      /visitante propuso la alternativa Delivery plan \(alternative\)/,
      /visitante eligió Delivery plan con la revisión 1.*Elegida/,
    ]);
    await expect(activity.getByRole("link", { name: "revisión 1" })).toHaveAttribute(
      "href",
      new RegExp(`^/revisions/[^?]+${access.replace("?", "\\?")}$`),
    );
  }

  await page.goto(`/projects/${PORTAL}`);
  await expect(page.getByText("Todavía no hay actividad")).toBeVisible();

  // Wide, beside the scenarios; narrow, after them.
  const sideBySide = async () => {
    const activity = await page.getByRole("region", { name: "Actividad" }).boundingBox();
    const main = await scenarios(page).boundingBox();
    return activity !== null && main !== null && activity.x >= main.x + main.width;
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await sideBySide()).toBe(true);
  await page.setViewportSize({ width: 1024, height: 900 });
  expect(await sideBySide()).toBe(false);
});

for (const [what, id] of [
  ["an id that is not a UUID", "portal"],
  ["a project that is not in the organization", demoId(999)],
]) {
  test(`${what} shows the not-found page, kept out of search engines`, async ({ page }) => {
    // As in the editor, the skeleton has streamed by the time the project turns out missing, so
    // the status stays 200 (Next.js, not-found.js); the noindex tag keeps it out of search engines.
    await page.goto(`/projects/${id}`);

    await expect(
      page.getByRole("heading", { level: 1, name: "No encontramos esta página" }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"][content="noindex"]').first()).toBeAttached();
  });
}

test("speaks English under /en", async ({ page }) => {
  await page.goto(`/en/projects/${PORTAL}`);

  await expect(page.getByRole("region", { name: "Scenarios" })).toBeVisible();
  await expect(page.getByRole("main").getByText("Fixed price", { exact: true })).toBeVisible();
});

test(
  "on a phone the page bar leads back to Proyectos, beside the project's name",
  { tag: "@phone-only" },
  async ({ page }) => {
    await page.goto(`/projects/${PORTAL}`);

    const bar = page.getByRole("main").locator("header");
    const title = bar.getByRole("heading", { level: 1, name: "Customer portal" });
    await expect(title).toBeVisible();
    // The client, named as such for a screen reader.
    await expect(bar.locator("p")).toHaveText("Cliente: Demo Client");
    await expect(bar.locator("p")).toBeVisible();
    // The trail narrows to the way back: «‹», 44 px under a finger, named after the parent.
    const trail = bar.getByRole("navigation", { name: "Ruta de navegación" });
    const back = trail.getByRole("link", { name: "Proyectos" });
    await expect(back).toBeVisible();
    expect(await back.boundingBox()).toMatchObject({ width: 44, height: 44 });
    await expect(trail.getByText("Customer portal")).toBeHidden();
    // One row: the way back beside the title.
    const [backBox, titleBox] = [await back.boundingBox(), await title.boundingBox()];
    expect(backBox!.x + backBox!.width).toBeLessThanOrEqual(titleBox!.x);
    expect(titleBox!.y).toBeLessThan(backBox!.y + backBox!.height);
    // The page names itself once: the app's bar above holds no trail.
    await expect(
      page.getByRole("banner").getByRole("navigation", { name: "Ruta de navegación" }),
    ).toHaveCount(0);

    await back.click();
    await expect(page).toHaveURL("/projects");
  },
);

test("on a phone the page never scrolls sideways", { tag: "@phone-only" }, async ({ page }) => {
  for (const project of [PORTAL, MOBILE]) {
    await page.goto(`/projects/${project}`);
    await expect(rows(page).first()).toBeVisible();
    await costsFold(page).click();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const access of ["", "?access=none"]) {
    test(
      `the project page has no accessibility violations in the ${colorScheme} theme${access && " without rate access"}`,
      { tag: "@phone" },
      async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        for (const project of [PORTAL, MOBILE]) {
          await page.goto(`/projects/${project}${access}`);
          await expect(scenarios(page)).toBeVisible();
          // Without rate access there are no costs to open.
          if (access === "") await costsFold(page).click();

          await expectNoAxeViolations(page);
        }
      },
    );
  }
}
