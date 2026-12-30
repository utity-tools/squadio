import type { Locator, Page } from "@playwright/test";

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
/** Of the same project as the one above, with a category without a rate. */
const MISSING_RATE = demoId(203);
const MONEY = /Cents\\*"\s*:/;

const compareUrl = (...ids: string[]) =>
  `/projects/${PORTAL}/compare?${ids.map((id) => `s=${id}`).join("&")}`;

/** Opens a column's ⋯, with the keyboard, and gives its menu. */
async function openActions(page: Page, table: Locator, name: string) {
  const actions = table.getByRole("button", { name: `Acciones de ${name}`, exact: true });
  await expectHydrated(actions);
  await actions.press("Enter");
  const menu = page.getByRole("menu", { name: `Acciones de ${name}`, exact: true });
  await expect(menu).toBeVisible();
  return menu;
}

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
  await expect(page.getByRole("heading", { level: 1, name: "Comparar escenarios" })).toBeVisible();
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
  const changes = page.getByRole("button", { name: "Cambios" });
  await expectHydrated(changes);
  await expect(changes).toHaveAttribute("aria-pressed", "true");
  await changes.press("Space");
  await expect(changes).toHaveAttribute("aria-pressed", "false");
  await expect(revenue).toContainText("Sin cambio");
  await expect(changes).toHaveAccessibleDescription("Todas las líneas");
  const people = table
    .getByRole("rowgroup")
    .filter({ has: page.getByRole("rowheader", { name: "Personas", exact: true }) });
  await expect(people).toContainText("Entra");
  // Each column leads to its scenario's editor; the trail leads back to the project.
  const actions = await openActions(page, table, "Plan B");
  await expect(actions.getByRole("menuitem", { name: "Abrir Plan B" })).toHaveAttribute(
    "href",
    `/scenarios/${PLAN_B}`,
  );
  await page.keyboard.press("Escape");
  await expect(table.getByRole("button", { name: "Acciones de Plan B" })).toBeFocused();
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
  const dialog = page.getByRole("dialog");
  const ask = async () => {
    const actions = await openActions(page, table, "Plan B");
    await expect(actions.getByRole("menuitem")).toHaveText(["Elegir Plan B", "Abrir Plan B"]);
    await expectNoAxeViolations(page, "[role=menu]");
    await actions.getByRole("menuitem", { name: "Elegir Plan B" }).press("Enter");
    await expect(dialog).toBeVisible();
  };
  // Left without choosing, the focus goes back to the ⋯.
  await ask();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(table.getByRole("button", { name: "Acciones de Plan B" })).toBeFocused();
  await ask();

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
  await expect(chosen).toContainText(/^Referencia.*Plan B/);
  await expect(chosen).toBeFocused();
  await expect(
    page.locator("main:visible").getByRole("row", { name: /^De un vistazo/ }),
  ).toContainText("Elegido");
  await expect(
    page.locator("main:visible").getByRole("status").filter({ hasText: "Se ha elegido «Plan B»." }),
  ).toHaveCount(1);
  // A chosen column only opens; the other one may be chosen instead.
  const columns = page.locator("main:visible").getByRole("table", { name: "Comparación" });
  await expect((await openActions(page, columns, "Plan B")).getByRole("menuitem")).toHaveText([
    "Abrir Plan B",
  ]);
  await page.keyboard.press("Escape");
  await expect((await openActions(page, columns, "Plan A")).getByRole("menuitem")).toHaveText([
    "Elegir Plan A",
    "Abrir Plan A",
  ]);
  await page.keyboard.press("Escape");
  await expectNoAxeViolations(page);
});

test(
  "without rate access it compares teams and hours, never money",
  {
    tag: "@phone",
  },
  async ({ page }) => {
    await page.goto(`/projects/${PORTAL}?access=none`);
    const response = page.waitForResponse((r) => r.url().includes("/compare?"));
    await pickBoth(page);

    await expect(page).toHaveURL(`${compareUrl(PLAN_A, PLAN_B)}&access=none`);
    const table = page.getByRole("table", { name: "Comparación" });
    await expect(table.getByRole("rowheader", { name: "Personas" })).toBeVisible();
    await expect(table.getByRole("rowheader", { name: "Resultado" })).toHaveCount(0);
    await expect(page.getByRole("main")).not.toContainText(/€|Margen|Tarifa|Pendiente/);
    expect(await (await response).text()).not.toMatch(MONEY);
    // Choosing freezes money: it is not offered (ADR 0005).
    const items = (await openActions(page, table, "Plan A")).getByRole("menuitem");
    await expect(items).toHaveText(["Abrir Plan A"]);
    await expect(items).toHaveAttribute("href", `/scenarios/${PLAN_A}?access=none`);
    await page.keyboard.press("Escape");
    await expectNoAxeViolations(page);
  },
);

/**
 * Nothing sticks out: neither the page past the screen, nor a cell past the card, which would cut
 * it, nor a cell's content past the cell. And no figure takes two lines.
 */
async function expectFits(page: Page) {
  const overflowing = await page.evaluate(() => {
    const out: string[] = [];
    const { scrollWidth, clientWidth } = document.documentElement;
    if (scrollWidth > clientWidth) out.push(`page: ${scrollWidth} px in ${clientWidth}`);
    const figure = /^[+−-]?[\d.,]+\s(€|€\/h|%|pp|h)$/;
    for (const table of document.querySelectorAll("main table")) {
      const card = table.parentElement!.getBoundingClientRect();
      for (const cell of table.querySelectorAll("td, th")) {
        const { width, right } = cell.getBoundingClientRect();
        // Hidden, or only heard.
        if (width < 2) continue;
        if (right > card.right + 0.5) out.push(`past the card: ${cell.textContent}`);
        if (cell.scrollWidth > cell.clientWidth) out.push(`past its cell: ${cell.textContent}`);
        const texts = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) {
          if (!figure.test(texts.currentNode.textContent!.trim())) continue;
          const range = document.createRange();
          range.selectNodeContents(texts.currentNode);
          const lines = new Set([...range.getClientRects()].map(({ top }) => Math.round(top)));
          if (lines.size > 1) out.push(`split: ${texts.currentNode.textContent}`);
        }
      }
    }
    return out;
  });
  expect(overflowing).toEqual([]);
}

test(
  "on a phone two scenarios share the screen in halves, with nothing cut",
  { tag: "@phone-only" },
  async ({ page }) => {
    await page.goto(compareUrl(PLAN_A, PLAN_B));
    const changes = page.getByRole("button", { name: "Cambios" });
    await expectHydrated(changes);
    await changes.click();
    const table = page.getByRole("table", { name: "Comparación" });

    for (const width of [375, 320]) {
      await page.setViewportSize({ width, height: 812 });
      await expectFits(page);
      // The line's name stands above its two figures, side by side.
      const row = table.getByRole("row", { name: /^Coste total/ });
      const name = (await row.getByRole("rowheader").boundingBox())!;
      const [a, b] = await Promise.all(
        [0, 1].map((at) => row.getByRole("cell").nth(at).boundingBox()),
      );
      expect(a!.y).toBeGreaterThanOrEqual(name.y + name.height - 1);
      expect(b!.y).toBeCloseTo(a!.y, 0);
      expect(b!.width).toBeCloseTo(a!.width, -1);
      await expect(table.getByRole("columnheader", { name: "Plan B" })).toBeInViewport({
        ratio: 0.5,
      });
    }
    // Both fit, so there is nothing to pick.
    await expect(page.getByRole("radiogroup", { name: "Escenario que se compara" })).toHaveCount(0);
  },
);

test(
  "on a phone a picker says which of three faces the baseline, and the third can be chosen",
  { tag: "@phone-only" },
  async ({ page, signInAs }) => {
    const { organizationId } = await signInAs("owner");
    const project = `/projects/${copyId(PORTAL, organizationId)}`;
    await page.goto(project);
    const duplicate = page.getByRole("button", { name: "Duplicar Plan A", exact: true });
    await expectHydrated(duplicate);
    await duplicate.click();
    await expect(page.getByRole("heading", { level: 1, name: "Plan A (copia)" })).toBeVisible();
    const third = new URL(page.url()).pathname.split("/").pop()!;
    const ids = [copyId(PLAN_A, organizationId), copyId(PLAN_B, organizationId), third];
    await page.goto(`${project}/compare?${ids.map((id) => `s=${id}`).join("&")}`);

    const main = page.locator("main:visible");
    const table = main.getByRole("table", { name: "Comparación" });
    const picker = main.getByRole("radiogroup", { name: "Escenario que se compara" });
    const head = (name: string) => table.getByRole("columnheader", { name, exact: true });
    await expect(picker.getByRole("radio")).toHaveText(["Plan B", "Plan A (copia)"]);
    await expectHydrated(picker.getByRole("radio").first());
    await expect(head("Plan B")).toBeVisible();
    await expect(head("Plan A (copia)")).toHaveCount(0);

    // The arrow moves focus; Space picks.
    await picker.getByRole("radio", { name: "Plan B" }).press("ArrowRight");
    await expect(picker.getByRole("radio", { name: "Plan A (copia)" })).toBeFocused();
    await page.keyboard.press("Space");
    await expect(head("Plan A (copia)")).toBeVisible();
    await expect(head("Plan B")).toHaveCount(0);
    for (const row of await table
      .getByRole("row")
      .filter({ has: page.getByRole("cell") })
      .all()) {
      await expect(row.getByRole("cell")).toHaveCount(2);
    }
    for (const width of [375, 320]) {
      await page.setViewportSize({ width, height: 812 });
      await expectFits(page);
    }
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
      await expectNoAxeViolations(page);
    }

    // With room for the three, every column shows and there is nothing to pick.
    await page.setViewportSize({ width: 820, height: 812 });
    await expect(picker).toHaveCount(0);
    await expect(table.getByRole("columnheader")).toHaveCount(4);
    await expectFits(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(head("Plan B")).toHaveCount(0);

    // Chosen, it becomes the baseline, and the picker offers the other two.
    await (
      await openActions(page, table, "Plan A (copia)")
    )
      .getByRole("menuitem", { name: /^Elegir/ })
      .click();
    await page.getByRole("dialog").getByRole("button", { name: "Elegir escenario" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(head("Plan A (copia)")).toContainText(/^Referencia/);
    await expect(table.getByRole("row", { name: /^De un vistazo/ })).toContainText("Elegido");
    await expect(head("Plan A (copia)")).toBeFocused();
    await expect(picker.getByRole("radio")).toHaveText(["Plan A", "Plan B"]);
    await expect(picker.getByRole("radio", { name: "Plan A" })).toBeChecked();
    await expect(head("Plan A")).toBeVisible();
    await expectFits(page);
  },
);

test(
  "on a phone a pending cost says what it misses, and a long word breaks instead of being cut",
  { tag: "@phone-only" },
  async ({ page }) => {
    await page.goto(`/projects/${RETAINER}/compare?s=${OTHER_PROJECT_SCENARIO}&s=${MISSING_RATE}`);
    const table = page.getByRole("table", { name: "Comparación" });
    const staff = table.getByRole("row", { name: /^Coste de personal/ }).getByRole("cell");
    await expect(staff.nth(1)).toContainText(/Pendiente.*Falta el coste de Data Engineer/);
    await expect(staff.nth(1)).toContainText("Sin diferencia");
    for (const width of [375, 320]) {
      await page.setViewportSize({ width, height: 812 });
      await expectFits(page);
    }
    await expectNoAxeViolations(page);

    // The demo has no such name, and a visitor can type one: a scenario's, or a role's.
    await table.evaluate((element) => {
      const word = "Reestructuracióninternacionalizada".repeat(2);
      for (const each of element.querySelectorAll("thead th [id], tbody:last-of-type td span")) {
        if (each.matches(":not(.whitespace-nowrap):not(:has(*))")) each.textContent = word;
      }
    });
    await expect(table.getByRole("columnheader").nth(2)).toContainText("Reestructuración");
    await expectFits(page);
  },
);

test(
  "the names and the leading figure stay in view while the lines scroll",
  { tag: "@phone" },
  async ({ page }) => {
    await page.goto(compareUrl(PLAN_A, PLAN_B));
    const table = page.getByRole("table", { name: "Comparación" });
    // By its place, since its name changes below.
    const head = table.getByRole("columnheader").nth(2);
    const glance = table.getByRole("rowheader", { name: "De un vistazo" });
    await expectHydrated(head.getByRole("button"));
    // A name longer than its two lines does not grow the heads over the lines.
    // Nor does the baseline's, which the other heads name.
    await table.evaluate((element) => {
      const long = "Reestructuración internacional ".repeat(6);
      const [label, name] = element.querySelectorAll("thead th:last-child p");
      label!.textContent = `Frente a ${long}`;
      name!.textContent = long;
    });
    const { width } = page.viewportSize()!;
    for (const [w, h] of width < 640
      ? [
          [375, 812],
          [320, 640],
        ]
      : [[1280, 720]]) {
      await page.setViewportSize({ width: w!, height: h! });
      await table.getByRole("rowheader", { name: "Personas" }).scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollBy(0, 200));
      await expect(glance).not.toBeInViewport();
      await expect(head).toBeInViewport({ ratio: 1 });
      const box = (await head.boundingBox())!;
      expect(box.y).toBeCloseTo(0, 0);
      expect(box.height).toBeLessThan(h! * 0.35);
      await expectFits(page);
      await expectNoAxeViolations(page);
    }
    // A phone on its side: the heads would cover most of it, so they scroll away.
    await page.setViewportSize({ width: 812, height: 375 });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(head).not.toBeInViewport();
  },
);

test(
  "the page's bar leaves going down and comes back going up, over the heads",
  { tag: "@phone" },
  async ({ page }) => {
    await page.goto(compareUrl(PLAN_A, PLAN_B));
    const table = page.getByRole("table", { name: "Comparación" });
    const title = page.getByRole("heading", { level: 1, name: "Comparar escenarios" });
    const head = table.getByRole("columnheader", { name: "Plan B" });
    await expectHydrated(head.getByRole("button"));
    const phone = page.viewportSize()!.width < 640;
    const back = page.getByRole("link", { name: "Customer portal" });
    const headTop = async () => (await head.boundingBox())!.y;

    await page.evaluate(() => window.scrollTo(0, 900));
    await expect(title).not.toBeInViewport();
    await expect.poll(headTop).toBeCloseTo(0, 0);

    await page.evaluate(() => window.scrollBy(0, -60));
    await expect(title).toBeInViewport({ ratio: 1 });
    await expect(back).toBeInViewport({ ratio: 1 });
    // The heads go right under it: nothing covers them, and no line shows between the two.
    const bar = page.locator("[data-bar] > div").first();
    await expect
      .poll(async () => {
        const { y, height } = (await bar.boundingBox())!;
        return Math.abs(y) + Math.abs((await headTop()) - height);
      })
      .toBeLessThan(1.5);
    // On a phone it is one low row: the heads and it leave most of the screen to the lines.
    if (phone) {
      const { y, height } = (await head.boundingBox())!;
      expect(y + height).toBeLessThan(812 * 0.35);
    }
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
      await expectNoAxeViolations(page);
    }

    await page.evaluate(() => window.scrollBy(0, 60));
    await expect(title).not.toBeInViewport();
    await expect.poll(headTop).toBeCloseTo(0, 0);

    // The keyboard goes back up to the filter, which the bar does not cover.
    await head.getByRole("button").focus();
    const filter = page.getByRole("button", { name: "Cambios" });
    while (!(await filter.evaluate((element) => element === document.activeElement))) {
      await page.keyboard.press("Shift+Tab");
    }
    await expect
      .poll(() =>
        filter.evaluate((element) => {
          const { left, top, width, height } = element.getBoundingClientRect();
          return element.contains(document.elementFromPoint(left + width / 2, top + height / 2));
        }),
      )
      .toBe(true);
    // And on to the way back, from further down.
    await page.evaluate(() => window.scrollTo(0, 900));
    // Out of sight, so the page has heard of the scroll.
    await expect(title).not.toBeInViewport();
    await expect(page.locator("[data-bar]")).toHaveCount(0);
    await back.evaluate((element) => element.focus({ preventScroll: true }));
    await expect(back).toBeInViewport({ ratio: 1 });
  },
);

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
