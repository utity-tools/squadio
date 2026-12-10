import { type Page, expect, test } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";
import { expectHydrated } from "./support/hydration";

// The projects list (board 05's page) as ADR 0017's list: every project of the demo with the
// scenario that speaks for it and, with rate access, its margin and status (docs/domain.md, "A
// project's margin"). The search, tab and order live in the URL. Needs the demo organization.

const list = (page: Page) => page.getByRole("list", { name: "Proyectos" });
const row = (page: Page, name: string) =>
  list(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name, exact: true }) });
const tabs = (page: Page) => page.getByRole("tablist", { name: "Filtrar proyectos" });
/** Any money figure: every amount is a field in cents. */
const MONEY = /Cents\\*"\s*:/;

test("lists the demo's projects with their scenario, margin and status", async ({ page }) => {
  await page.goto("/projects?order=name");

  await expect(page.getByRole("heading", { level: 1, name: "Proyectos" })).toBeVisible();
  await expect(tabs(page).getByRole("tab")).toHaveText([
    /^Todos\s*5$/,
    /^Por decidir/,
    /^En riesgo/,
    /^En objetivo/,
  ]);
  await expect(page.getByRole("button", { name: "Orden: Nombre" })).toBeVisible();
  await expect(list(page).getByRole("link")).toHaveText([
    "Customer portal",
    "Internal tooling",
    "Mobile app",
    "Platform upkeep",
    "Support retainer",
  ]);
  await expect(row(page, "Customer portal")).toContainText("Demo Client · Precio cerrado");
  await expect(row(page, "Customer portal")).toContainText("2 escenarios Sin elegir");
  // Two unchosen scenarios: the range of their margins, with the worst status, and no %.
  await expect(row(page, "Customer portal")).toContainText(/€\s–\s[-−]?[\d.]+\s€/);
  await expect(row(page, "Customer portal")).not.toContainText("%");

  const mobile = row(page, "Mobile app");
  await expect(mobile).toContainText("Delivery plan");
  await expect(mobile.getByText("Elegido")).toBeVisible();
  await expect(mobile).toContainText(/€\s·\s[-−]?[\d,]+\s%/);
  await expect(
    mobile.locator('[data-tone="ok"], [data-tone="warn"], [data-tone="bad"]'),
  ).toHaveCount(1);

  const tooling = row(page, "Internal tooling");
  await expect(tooling).toContainText("First draft Borrador");
  await expect(tooling.getByText("Pendiente")).toBeVisible();
  await expect(tooling).toContainText("Falta el precio");
  await expect(page.getByText("Los márgenes de proyectos distintos no se suman.")).toBeVisible();
});

test("searches and filters by tab, kept in the URL, and Back undoes the tab", async ({ page }) => {
  await page.goto("/projects");
  const search = page.getByRole("searchbox", { name: "Buscar por proyecto o cliente" });
  await expectHydrated(search);

  await tabs(page)
    .getByRole("tab", { name: /^Por decidir/ })
    .click();
  await expect(page).toHaveURL("/projects?tab=decide");
  await expect(list(page).getByRole("link", { name: "Mobile app" })).toHaveCount(0);
  await search.fill("portal");
  await expect(list(page).getByRole("link")).toHaveText(["Customer portal"]);
  await expect(page).toHaveURL("/projects?tab=decide&q=portal");

  await page.goBack();
  await expect(page).toHaveURL("/projects");
  await expect(list(page).getByRole("link")).toHaveCount(5);
});

test("offers a visitor no way to create a project: the demo is not theirs", async ({ page }) => {
  await page.goto("/projects");

  await expect(list(page)).toBeVisible();
  // Only a signed-in member with rate access creates projects (ADR 0005, ADR 0012); E2E never
  // signs in, so unit and database tests cover that side.
  await expect(page.getByRole("button", { name: /Nuevo proyecto|Crear proyecto/ })).toHaveCount(0);
});

test("marks Proyectos in the sidebar and leaves out a trail that repeats the heading", async ({
  page,
}) => {
  await page.goto("/projects");

  const projects = page
    .getByRole("navigation", { name: "Secciones" })
    .getByRole("link", { name: "Proyectos" });
  await expect(projects).toHaveAttribute("aria-current", "page");
  await expect(projects).toHaveAttribute("href", "/projects");
  // From lg the trail sits above the page only with two crumbs or more (ADR 0017): here it would
  // only repeat «Proyectos».
  await expect(page.getByRole("heading", { level: 1, name: "Proyectos" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Ruta de navegación" })).toBeHidden();
  await expect(page).toHaveTitle(/Proyectos/);
});

test("without rate access lists projects and scenarios, and no money at all", async ({ page }) => {
  const response = await page.goto("/projects?access=none");

  await expect(tabs(page).getByRole("tab")).toHaveText([/^Todos/, /^Por decidir/]);
  await expect(page.getByRole("button", { name: /^Orden/ })).toHaveCount(0);
  await expect(row(page, "Mobile app").getByText("Elegido")).toBeVisible();
  await expect(list(page)).not.toContainText(/€|%|Pendiente|Falta/);
  await expect(
    page.getByText("Los márgenes los ven las personas con acceso a tarifas."),
  ).toBeVisible();
  const html = (await response?.text()) ?? "";
  expect(html).not.toMatch(MONEY);
  expect(html).not.toMatch(/BasisPoints\\*"\s*:/);
  await expect(page.getByRole("main")).not.toContainText(/€|\d\s?%/);
});

test("speaks English under /en", async ({ page }) => {
  await page.goto("/en/projects");

  const projects = page.getByRole("list", { name: "Projects" }).getByRole("listitem");
  await expect(projects.filter({ hasText: /^Customer portal/ })).toContainText(
    "2 scenarios Not chosen",
  );
  await expect(projects.filter({ hasText: /^Support retainer/ })).toContainText(
    "Demo Client · Time and materials",
  );
});

test(
  "on a phone the ☰ menu offers Proyectos, marked, and the list fits the width",
  { tag: "@phone-only" },
  async ({ page }) => {
    await page.goto("/projects");

    const open = page.getByRole("button", { name: "Abrir el menú" });
    await expectHydrated(open);
    await open.click();
    const panel = page.getByRole("dialog", { name: "Menú" });
    await expect(panel.getByRole("link", { name: "Proyectos" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.keyboard.press("Escape");

    // One row per project: the page never scrolls sideways.
    await expect(list(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
      page.viewportSize()?.width,
    );
  },
);

for (const colorScheme of ["light", "dark"] as const) {
  for (const access of ["", "?access=none"]) {
    test(
      `the list has no accessibility violations in the ${colorScheme} theme${access && " without rate access"}`,
      { tag: "@phone" },
      async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await page.goto(`/projects${access}`);
        await expect(list(page)).toBeVisible();

        await expectNoAxeViolations(page);
      },
    );
  }
}
