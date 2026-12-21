import { expect, test } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";
import { expectHydrated } from "./support/hydration";
import { decisionBox, openTeam, scenarioCard } from "./support/scenario-card";

// Needs the demo organization: `pnpm db:migrate` and `pnpm db:seed` (CI does both).
const GUIDE_SCENARIO = "6d656d6f-0000-4000-8000-000000000200";

test("a demo scenario opens with its bar, card, team and summary", async ({ page }) => {
  await page.goto(`/scenarios/${GUIDE_SCENARIO}`);

  await expect(page).toHaveTitle("Escenario · Squadio");
  // The card says the scenario's terms and where it stands (ADR 0017).
  const card = scenarioCard(page);
  // The bar names the page and leads back to the project; the card is a group named after it.
  const bar = page.getByRole("region", { name: "Datos del escenario" });
  await expect(bar.getByRole("heading", { level: 1, name: "Plan A" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Plan A" })).toBeVisible();
  // Where it stands, why, and its choice, in the card's decision box.
  await expect(decisionBox(page)).toBeVisible();
  await expect(decisionBox(page).getByRole("button", { name: "Elegir escenario" })).toBeVisible();
  const trail = bar.getByRole("navigation", { name: "Ruta de navegación" });
  await expect(trail.getByRole("listitem")).toHaveText(["Proyectos", "Customer portal", "Plan A"]);
  await expect(trail.getByRole("link", { name: "Customer portal" })).toHaveAttribute(
    "href",
    "/projects/6d656d6f-0000-4000-8000-000000000100",
  );
  await expect(card).toContainText(/Precio cerrado · 1 abr\s–\s29 sept 2027/);
  // The bar says the status for choosing, which leads to the box.
  await expect(bar.getByRole("button", { name: /^Estado para elegir: / })).toBeVisible();
  await expect(bar.getByRole("button", { name: "Elegir escenario" })).toHaveCount(0);
  await page.getByRole("tab", { name: "Detalles" }).click();
  await expect(page.getByText("130 días laborables")).toBeVisible();
  await expect(page.getByRole("region", { name: "Equipo", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Resumen", exact: true })).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: "Tema" })).toBeVisible();
});

test("the scenario page hydrates without errors, in both languages", async ({ page }) => {
  // The page is drawn again in the browser from the store (slice 3): any text the browser formats
  // differently from the server, such as a date range, is a hydration error.
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  for (const path of [`/scenarios/${GUIDE_SCENARIO}`, `/en/scenarios/${GUIDE_SCENARIO}`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: "Plan A" })).toBeVisible();
    await expectHydrated(page.getByRole("heading", { level: 1, name: "Plan A" }));
  }
  expect(errors).toEqual([]);
});

test("the scenario page speaks English under /en", async ({ page }) => {
  await page.goto(`/en/scenarios/${GUIDE_SCENARIO}`);

  await expect(page.getByRole("region", { name: "Team", exact: true })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Result" })).toBeVisible();
  await expect(scenarioCard(page)).toContainText(/Fixed price · /);
});

for (const [what, id] of [
  ["an id that is not a UUID", "plan-a"],
  ["a scenario that is not in the organization", "00000000-0000-4000-8000-000000000000"],
]) {
  test(`${what} shows the not-found page, kept out of search engines`, async ({ page }) => {
    // The skeleton has streamed by the time the scenario turns out missing, so the status stays
    // 200 (Next.js, not-found.js); the noindex tag is what keeps the page out of search engines.
    await page.goto(`/scenarios/${id}`);

    await expect(
      page.getByRole("heading", { level: 1, name: "No encontramos esta página" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/");
    await expect(page.locator('meta[name="robots"][content="noindex"]').first()).toBeAttached();
    await expectNoAxeViolations(page);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`the scenario page has no accessibility violations in the ${colorScheme} theme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto(`/scenarios/${GUIDE_SCENARIO}`);
    // The heading is not in the skeleton: once it shows, the page has loaded.
    await expect(page.getByRole("heading", { level: 1, name: "Plan A" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    // The view is chosen once the page hydrates, and its button's colours then change.
    await expect(page.getByRole("radio", { name: "Árbol" })).toBeChecked();

    await expectNoAxeViolations(page);
  });
}

test("hiding the panel keeps the page's heading, and the status brings the card back", async ({
  page,
}) => {
  await page.goto(`/scenarios/${GUIDE_SCENARIO}`);
  const bar = page.getByRole("region", { name: "Datos del escenario" });
  const hide = bar.getByRole("button", { name: "Ocultar el panel" });
  await expectHydrated(hide);
  await expect(hide).toHaveAttribute("aria-expanded", "true");

  await hide.click();
  await expect(page.getByRole("region", { name: "Resumen", exact: true })).toBeHidden();
  await expect(bar.getByRole("button", { name: "Mostrar el panel" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(page.getByRole("heading", { level: 1, name: "Plan A" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Árbol" })).toBeChecked();
  await expectNoAxeViolations(page);

  await bar.getByRole("button", { name: /^Estado para elegir: / }).click();
  await expect(page.getByRole("region", { name: "Resumen", exact: true })).toBeVisible();
  await expect(decisionBox(page)).toBeFocused();
});

test(
  "on a phone the scenario's card leads, under a bar that stays, with the team in a tab",
  { tag: "@phone-only" },
  async ({ page }) => {
    await page.goto(`/scenarios/${GUIDE_SCENARIO}`);
    const bar = page.getByRole("region", { name: "Datos del escenario" });
    const table = page.getByRole("tabpanel", { name: "Equipo" }).getByRole("treegrid");

    // Its terms and where it stands first, in view without scrolling, and its result open.
    await expect(scenarioCard(page)).toContainText(/Precio cerrado · 1 abr/);
    await expect(
      decisionBox(page).getByRole("button", { name: "Elegir escenario" }),
    ).toBeInViewport();
    const tabs = page.getByRole("tablist", { name: "Ficha del escenario" }).getByRole("tab");
    await expect(tabs).toHaveText(["Resultado", "Equipo", /^Historial/, "Detalles"]);
    await expect(page.getByRole("region", { name: "Margen neto" })).toBeVisible();
    await expect(table).toHaveCount(0);

    // The team takes the result's place under the tabs, one line of them whatever the phone.
    await openTeam(page);
    await expect(table).toBeVisible();
    await expect(page.getByRole("region", { name: "Margen neto" })).toHaveCount(0);
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 812 });
      const boxes = await Promise.all((await tabs.all()).map((tab) => tab.boundingBox()));
      expect(new Set(boxes.map((box) => box!.y)).size).toBe(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0);
    }
    // The team is read-only here, so there is nothing to undo, and no panel to put away.
    await expect(bar.getByRole("button", { name: "Deshacer" })).toBeHidden();
    await expect(bar.getByRole("button", { name: "Ocultar el panel" })).toBeHidden();

    const actions = bar.getByRole("button", { name: "Acciones de Plan A" });
    await expectHydrated(actions);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(bar).toBeInViewport({ ratio: 1 });
    await actions.tap();
    const menu = page.getByRole("menu", { name: "Acciones de Plan A" });
    for (const item of await menu.getByRole("menuitem").all()) {
      expect((await item.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);
    }
    await page.keyboard.press("Escape");
    // Closing gives the focus back, which would scroll to the button after the page is scrolled.
    await expect(actions).toBeFocused();

    // Zoomed in, the window is short: the bar scrolls away instead of covering most of it.
    await page.setViewportSize({ width: 320, height: 256 });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(bar).not.toBeInViewport();

    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
      await expectNoAxeViolations(page);
    }
  },
);

test("turning a tablet moves the team beside the card, with its selection and the focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 600, height: 960 });
  await page.goto(`/scenarios/${GUIDE_SCENARIO}`);
  await openTeam(page);
  const lead = page.getByRole("treegrid").getByRole("row", { name: /^Tech lead/ });
  await lead.click();
  await expect(lead).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Equipo" }).focus();

  await page.setViewportSize({ width: 960, height: 600 });
  await expect(page.getByRole("tab", { name: "Equipo" })).toBeHidden();
  await expect(page.getByRole("tab", { name: "Resultado" })).toBeFocused();
  const team = page.getByRole("region", { name: "Equipo", exact: true });
  await expect(team.getByRole("row", { name: /^Tech lead/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  await page.setViewportSize({ width: 600, height: 960 });
  await expect(page.getByRole("tab", { name: "Equipo" })).toHaveAttribute("aria-selected", "true");
  await expect(lead).toHaveAttribute("aria-selected", "true");
});
