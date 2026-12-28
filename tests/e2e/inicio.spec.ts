import type { Page } from "@playwright/test";
import { drizzle } from "drizzle-orm/node-postgres";

import { projects } from "@/db/schema";
import { withOrganization } from "@/db/tenant";

import { expectNoAxeViolations } from "./support/axe";
import { expectHydrated } from "./support/hydration";
import { expect, test } from "./support/signed-in";

// Inicio at /home (boards 01 and 14, decisions of 2026-11-05): the demo organization at a glance.
// `/` is the public landing (home.spec.ts). Needs the demo organization.

const demoId = (n: number) => `6d656d6f-0000-4000-8000-${String(n).padStart(12, "0")}`;
const MONEY = /Cents\\*"\s*:/;

const inbox = (page: Page) => page.getByRole("region", { name: "Te necesita" });
/** A group of «Te necesita», by its name with its count. */
const group = (page: Page, name: string) => inbox(page).getByRole("group", { name });

test("names the organization and today", async ({ page }) => {
  await page.goto("/home");

  await expect(page).toHaveTitle("Inicio · Squadio");
  await expect(page.getByRole("heading", { level: 1, name: "Inicio" })).toBeVisible();
  await expect(page.getByRole("main")).toContainText(/Consultora Demo · \p{L}+, \d+ \p{L}+ \d{4}/u);
});

test(
  "opens with the demo's figures, and each opens its tab",
  { tag: "@phone" },
  async ({ page }) => {
    await page.goto("/home");

    const figures = page.getByRole("list", { name: "De un vistazo" }).getByRole("link");
    await expect(figures).toHaveText([
      "4 Por decidir",
      "4 Por corregir y avisos",
      /^\d Proyectos bajo objetivo$/,
      /^\d+\s% Ocupación máx\. hoy, /,
    ]);
    const underTarget = figures.nth(2);
    await expectHydrated(underTarget);
    await underTarget.click();

    await expect(page.getByRole("region", { name: "Proyectos" })).toBeInViewport();
    await expect(page.getByRole("tab", { name: "Proyectos 5" })).toBeFocused();
    await expect(page).toHaveURL("/home?tab=projects");
  },
);

test("the sections are tabs, the open one kept in the URL", { tag: "@phone" }, async ({ page }) => {
  await page.goto("/home");
  const occupancyTab = page.getByRole("tab", { name: "Ocupación" });
  const occupancy = page.getByRole("region", { name: "Ocupación hoy por categoría" });
  await expect(inbox(page)).toBeVisible();
  await expect(occupancy).toBeHidden();

  await expectHydrated(occupancyTab);
  await occupancyTab.click();
  await expect(occupancy).toBeVisible();
  await expect(inbox(page)).toBeHidden();
  await expect(page).toHaveURL("/home?tab=occupancy");

  // A reload opens it again, and Back undoes the choice.
  await page.reload();
  await expect(occupancy).toBeVisible();
  await expectHydrated(occupancyTab);
  await page.goBack();
  await expect(inbox(page)).toBeVisible();
});

test(
  "no tab of Inicio scrolls sideways or has accessibility violations",
  { tag: "@phone" },
  async ({ page }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      for (const path of ["?tab=inbox", "?tab=projects", "?tab=occupancy", "?access=none"]) {
        await page.goto(`/home${path}`);
        // The outline has no tabs: they are the content's.
        await expect(page.getByRole("tab", { name: "Ocupación" })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
          page.viewportSize()!.width,
        );
        await expectNoAxeViolations(page);
      }
    }
  },
);

test("lists the projects with their margins, riskiest first", async ({ page }) => {
  await page.goto("/home?tab=projects");

  const projects = page.getByRole("region", { name: "Proyectos" });
  await expect(projects.getByRole("list", { name: "Proyectos" }).getByRole("listitem")).toHaveCount(
    5,
  );
  // The demo's two chosen scenarios are under target: the riskiest there are.
  await expect(projects.getByRole("listitem").first()).toContainText("Mobile app");
  await expect(projects.getByRole("link", { name: "Ver todos" })).toHaveAttribute(
    "href",
    "/projects",
  );
});

test("lists what is left to decide: projects without a choice and the alternative to review", async ({
  page,
}) => {
  await page.goto("/home");

  const items = group(page, "Por decidir 4").getByRole("listitem");
  await expect(items).toHaveCount(4);
  await expect(items.nth(0)).toContainText("Customer portal: sin escenario elegido");
  await expect(items.nth(3)).toContainText("Delivery plan (alternative): alternativa por revisar");
  await items.nth(3).getByRole("link").click();
  await expect(page).toHaveURL(`/scenarios/${demoId(207)}`);
});

test("lists the corrections once each, and the warnings apart", async ({ page }) => {
  await page.goto("/home");

  const items = group(page, "Por corregir 3").getByRole("listitem");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText("Coste de Data Engineer");
  await expect(items.nth(0)).toContainText("Support retainer › Data platform");
  await expect(items.nth(1)).toContainText("Tarifa de venta de Data Engineer");
  await expect(items.nth(2)).toContainText("Precio de Internal tooling");
  await expect(items.nth(2).getByRole("link")).toHaveAttribute("href", `/projects/${demoId(102)}`);
  await expect(group(page, "Avisos 1").getByRole("listitem")).toHaveText([
    /Tope de presupuesto superado/,
  ]);

  await items.nth(0).getByRole("link").click();
  await expect(page).toHaveURL(`/scenarios/${demoId(203)}`);
});

test(
  "on a phone an item's state is over its title, and what is at stake shares a line with its verb",
  { tag: "@phone-only" },
  async ({ page }) => {
    await page.goto("/home");

    const item = inbox(page).getByRole("listitem").first();
    const chip = item.locator("[data-tone]", { hasText: "En objetivo" });
    const title = item.getByText("Customer portal: sin escenario elegido");
    await expect(title).toBeVisible();
    const [state, name] = [(await chip.boundingBox())!, (await title.boundingBox())!];
    expect(state.y + state.height).toBeLessThanOrEqual(name.y);
    expect(state.width).toBeLessThan(name.width);

    const stake = (await item.getByText(/€ – .*€/).boundingBox())!;
    const verb = (await item.getByRole("link").boundingBox())!;
    expect(stake.y).toBeGreaterThan(verb.y);
    expect(stake.y + stake.height).toBeLessThan(verb.y + verb.height);
    expect(stake.x + stake.width).toBeLessThan(verb.x);
  },
);

test(
  "the figure to fix goes to its group, from another tab too",
  { tag: "@phone" },
  async ({ page }) => {
    // Lower than the group is tall: what matters is that its start is in view.
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 420 });
    await page.goto("/home?tab=projects");
    const figure = page.getByRole("link", { name: "4 Por corregir y avisos" });
    await expectHydrated(figure);
    await figure.click();

    await expect(group(page, "Por corregir 3")).toBeFocused();
    const heading = group(page, "Por corregir 3").getByRole("heading");
    await expect(heading).toBeInViewport({ ratio: 1 });
    expect((await heading.boundingBox())!.y).toBeLessThan(140);
  },
);

test("shows today's occupancy of each category with active people", async ({ page }) => {
  await page.goto("/home?tab=occupancy");

  const occupancy = page.getByRole("region", { name: "Ocupación hoy por categoría" });
  await expect(occupancy.getByRole("listitem")).toHaveCount(5);
  // Its bars stay short enough to compare at a glance, however wide the page.
  expect((await occupancy.boundingBox())!.width).toBeLessThanOrEqual(672);
  await expect(occupancy).toContainText("Senior Developer");
  await expect(occupancy).not.toContainText("Data Engineer");
  await expect(occupancy.getByRole("listitem").first()).toContainText(/\d+\s%$/);
});

test("marks Inicio, which the logo leads to too", async ({ page }) => {
  await page.goto("/home");

  const home = page.getByRole("navigation", { name: "Secciones" }).getByRole("link", {
    name: "Inicio",
  });
  await expect(home).toHaveAttribute("aria-current", "page");
  await expect(home).toHaveAttribute("href", "/home");
  await expect(page.getByRole("link", { name: "Squadio, Inicio" })).toHaveAttribute(
    "href",
    "/home",
  );
});

test("without rate access shows projects, people and occupancy, and no money", async ({ page }) => {
  const response = await page.goto("/home?access=none");

  await expect(page.getByRole("list", { name: "De un vistazo" })).toContainText(
    "15 Personas activas",
  );
  await expect(inbox(page)).toHaveCount(0);
  const decide = page.getByRole("region", { name: "Por decidir 4" });
  await expect(decide.getByRole("listitem")).toHaveCount(4);
  // Every section is on the page, the closed tabs' too: none has money.
  await expect(page.getByRole("main")).not.toContainText(/€|Pendiente|Falta|Aviso/);
  expect((await response?.text()) ?? "").not.toMatch(MONEY);

  const projectsTab = page.getByRole("tab", { name: "Proyectos 5" });
  await expectHydrated(projectsTab);
  await projectsTab.click();
  await expect(
    page.getByRole("list", { name: "Proyectos" }).getByRole("listitem").first(),
  ).toContainText("Customer portal");
  await page.getByRole("tab", { name: "Ocupación" }).click();
  await expect(page.getByRole("region", { name: "Ocupación hoy por categoría" })).toBeVisible();
});

test("speaks English under /en", async ({ page }) => {
  await page.goto("/en/home");

  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
  const needs = page.getByRole("region", { name: "Needs you" });
  await expect(needs).toContainText("Customer portal: no chosen scenario");
  await expect(needs.getByRole("group", { name: "To fix 3" })).toBeVisible();
});

test("on a phone the ☰ menu marks Inicio, and the page never scrolls sideways", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/home");

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const open = page.getByRole("button", { name: "Abrir el menú" });
  await expectHydrated(open);
  await open.click();
  await expect(
    page.getByRole("dialog", { name: "Menú" }).getByRole("link", { name: "Inicio" }),
  ).toHaveAttribute("aria-current", "page");
});

test("the keyboard goes from the figures to the tabs, the inbox and the projects in order", async ({
  page,
}) => {
  await page.goto("/home");
  const lastFigure = page.getByRole("link", { name: /Ocupación máx\. hoy/ });
  await expectHydrated(lastFigure);
  await lastFigure.focus();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("tab", { name: "Te necesita" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("tabpanel", { name: "Te necesita" })).toBeFocused();
  await page.keyboard.press("Tab");
  // Eight items, one link each: what is left to decide first, the warning last.
  const links = inbox(page).getByRole("link");
  await expect(links).toHaveCount(8);
  await expect(links.first()).toBeFocused();
  for (let item = 1; item < 8; item++) {
    await page.keyboard.press("Tab");
    await expect(links.nth(item)).toBeFocused();
  }
  await expect(links.last()).toHaveAccessibleName(/^Abrir Over budget/);

  const inboxTab = page.getByRole("tab", { name: "Te necesita" });
  await inboxTab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Proyectos 5" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Proyectos" })).toBeVisible();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Ver todos" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Mobile app", exact: true })).toBeFocused();
});

test("an owner with everything set up creates projects from Inicio, with no first steps", async ({
  page,
  signInAs,
}) => {
  await signInAs("owner");
  await page.goto("/home");

  await expect(inbox(page)).toBeVisible();
  await expect(page.getByRole("region", { name: "Primeros pasos" })).toHaveCount(0);
  const create = page.getByRole("button", { name: "Nuevo proyecto" });
  await expectHydrated(create);
  await create.click();
  await expect(page.getByRole("dialog", { name: "Nuevo proyecto" })).toBeVisible();
});

test("an owner without projects finds the first steps, the third one next", async ({
  page,
  signInAs,
  database,
}) => {
  const { organizationId } = await signInAs("owner");
  await withOrganization(drizzle(database), { organizationId, rateAccess: true }, (tx) =>
    tx.delete(projects),
  );
  await page.goto("/home");

  const steps = page.getByRole("region", { name: "Primeros pasos" });
  await expect(steps).toContainText("2 de 4");
  await expect(steps.getByRole("listitem").nth(0)).toContainText("Hecho");
  await expect(steps.getByRole("listitem").nth(2)).toHaveAttribute("aria-current", "step");
  // Only the next step carries its action (I-02): the last one waits without a link.
  await expect(steps.getByRole("listitem").nth(3).getByRole("link")).toHaveCount(0);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  const create = steps.getByRole("button", { name: "Nuevo proyecto" });
  await expectHydrated(create);
  await create.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Nuevo proyecto" })).toBeVisible();
});

test("a viewer reads what is left to decide, with no money, first steps or new project", async ({
  page,
  signInAs,
}) => {
  await signInAs("viewer");
  await page.goto("/home");

  await expect(page.getByRole("region", { name: "Por decidir 4" })).toBeVisible();
  await expect(inbox(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Primeros pasos" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Nuevo proyecto" })).toHaveCount(0);
  await expect(page.getByRole("main")).not.toContainText("€");
});
