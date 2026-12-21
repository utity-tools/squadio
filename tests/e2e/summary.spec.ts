import { type Page, expect, test } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";
import { expectHydrated } from "./support/hydration";
import { openNotices } from "./support/scenario-card";
import { openBreakdown } from "./support/summary";

// Needs the demo organization: `pnpm db:migrate` and `pnpm db:seed` (CI does both). Plan A is the
// guide case team, costed with the 2027 calendar (docs/domain.md, "Configuration per
// organization"), so its figures differ slightly from the guide case's.
const GUIDE_SCENARIO = "6d656d6f-0000-4000-8000-000000000200";
// One demo scenario per summary warning (src/db/demo-seed.ts).
const OVER_BUDGET_SCENARIO = "6d656d6f-0000-4000-8000-000000000202";
const MISSING_RATE_SCENARIO = "6d656d6f-0000-4000-8000-000000000203";
const MISSING_PRICE_SCENARIO = "6d656d6f-0000-4000-8000-000000000204";

const rail = (page: Page) => page.getByRole("region", { name: "Resumen", exact: true });
const region = (page: Page, name: string) => rail(page).getByRole("region", { name });
/** The team's notices over the team (E-09), where the editor lists the ledger's warnings. */
const notices = (page: Page, name = "Avisos del equipo") =>
  page.getByRole("region", { name }).getByRole("listitem");
const notice = (page: Page, kind: string) =>
  notices(page).and(page.locator(`[data-notice=${kind}]`));
/** Intl separates figures from their units with no-break spaces. */
const figure = (text: string) => new RegExp(text.replaceAll(" ", "[\\s\\u00a0\\u202f]"));
/** Staff cost by category is folded under its count, inside the breakdown: open both to read it. */
async function categoryTable(page: Page) {
  await openBreakdown(page);
  await rail(page)
    .getByText(/^Coste de personal por categoría \(\d+\)$/)
    .click();
  return rail(page).getByRole("table", { name: "Coste de personal por categoría" });
}

test("the rail leads with the net margin, its status and the key figures", async ({ page }) => {
  await page.goto(`/scenarios/${GUIDE_SCENARIO}`);

  const headline = region(page, "Margen neto");
  await expect(headline).toContainText(figure("63.356 €"));
  await expect(headline).toContainText(figure("31,7 %"));
  await expect(headline.getByText("En objetivo")).toBeVisible();
  // The bar's legend says the cost and the target (E-03); a complete result needs no count.
  await expect(headline).toContainText(figure("Coste total 68,3 %"));
  await expect(headline).toContainText(figure("Objetivo 25 %"));
  await expect(rail(page).getByText(/^Completo ·/)).toHaveCount(0);

  const figures = region(page, "Cifras clave").getByRole("definition");
  await expect(figures).toHaveText([figure("84,04 €/h"), figure("2379,92 h"), "3 + 1 vacante"]);
});

test("the rail lists the result lines and staff cost by category", async ({ page }) => {
  await page.goto(`/scenarios/${GUIDE_SCENARIO}`);

  // At a glance: revenue, total cost and the net margin; the rest folds, counted.
  const lines = region(page, "Cuenta de resultados").getByRole("rowheader");
  await expect(lines).toHaveText([
    "Ingresos · precio cerrado",
    "Subtotal Coste total",
    figure("Margen neto · 31,7 %"),
  ]);
  await expect(rail(page).getByText("Ver desglose (6 líneas)")).toBeVisible();

  await openBreakdown(page);
  await expect(lines).toHaveText([
    "Ingresos · precio cerrado",
    figure("Coste de personal · 2379,92 h"),
    "Cloud · coste extra mensual",
    "Subtotal Coste directo",
    // A margin's % is its hint: the amount column holds the amount alone.
    figure("Margen directo · \\d+(,\\d+)? %"),
    figure("Overhead · 15 %"),
    figure("Buffer · 10 %"),
    "Subtotal Coste total",
    figure("Margen neto · 31,7 %"),
  ]);

  const categories = await categoryTable(page);
  await expect(categories.getByRole("rowheader")).toHaveText([
    "Project Manager",
    "Senior Developer",
    "Frontend Developer",
    "DevOps Engineer",
  ]);
  // DevOps has two active people: its rate reveals a salary (rule j).
  await expect(
    categories.getByRole("row").filter({ hasText: "DevOps Engineer" }).locator("+ tr"),
  ).toHaveText("Categoría pequeña: su coste puede revelar un salario");
});

test("without rate access the page shows team and hours and sends no money", async ({ page }) => {
  const response = await page.goto(`/scenarios/${GUIDE_SCENARIO}?access=none`);

  const team = region(page, "Equipo y horas");
  await expect(team).toContainText(figure("3120 h"));
  await expect(team).toContainText(figure("2379,92 h"));
  await expect(
    team.getByText("Los costes y márgenes los ven las personas con acceso a tarifas."),
  ).toBeVisible();
  await expect(region(page, "Margen neto")).toHaveCount(0);
  expect(await page.locator("body").innerText()).not.toContain("€");
  // Not hidden but absent: the HTML and its streamed payload carry no result line (ADR 0005).
  const html = (await response?.text()) ?? "";
  expect(html).not.toContain("netMarginCents");
  expect(html).not.toContain("staffCostByCategory");
  expect(html).not.toContain("€");
  expect(html).not.toContain("63.356");
});

test("the rail speaks English under /en", async ({ page }) => {
  await page.goto(`/en/scenarios/${GUIDE_SCENARIO}`);

  const headline = page
    .getByRole("region", { name: "Summary", exact: true })
    .getByRole("region", { name: "Net margin" });
  await expect(headline.getByText("On target")).toBeVisible();
  await expect(headline).toContainText(figure("€63,356"));
});

test("a T&M scenario above its budget cap warns and keeps its margin", async ({ page }) => {
  await page.goto(`/scenarios/${OVER_BUDGET_SCENARIO}`);

  const card = notice(page, "budgetCapExceeded");
  await expect(card.locator("p")).toHaveText(
    figure("Los ingresos, 51.565 €, superan el tope de 50.000 €."),
  );
  await expect(card).toHaveAttribute("data-tone", "warn");
  // The rail no longer repeats it.
  await expect(rail(page).getByText("superan el tope")).toHaveCount(0);
  // The cap is a warning, not the margin's status: the headline keeps its figure and status.
  const headline = region(page, "Margen neto");
  await expect(headline).not.toContainText("Pendiente");
  await expect(headline.getByText(/^(En objetivo|Bajo objetivo|Pérdidas)$/)).toBeVisible();
  await expect(
    region(page, "Cuenta de resultados").getByRole("row").filter({ hasText: "Ingresos" }),
  ).toContainText(figure("51.565 €"));
});

test("without a category's rate the rail keeps every line it can and names what is missing", async ({
  page,
}) => {
  await page.goto(`/scenarios/${MISSING_RATE_SCENARIO}`);

  // Time and materials: the category's rate holds its sell rate too, so revenue misses it as well.
  // It blocks the choice (rule k): first, and in red.
  const card = notices(page).first();
  await expect(card.locator("p")).toHaveText(
    "Faltan el coste y la tarifa de venta de Data Engineer: no se puede elegir.",
  );
  await expect(card).toHaveAttribute("data-tone", "bad");
  // T&M: the revenue needs the rate too, so the budget cap is not judged (rule e).
  await expect(notice(page, "budgetCapExceeded")).toHaveCount(0);

  const headline = region(page, "Margen neto");
  await expect(headline.getByText("Pendiente", { exact: true })).toBeVisible();
  await expect(
    headline.getByText("Faltan el coste y la tarifa de venta de Data Engineer"),
  ).toBeVisible();
  await expect(rail(page).getByText("Parcial · 0 de 8 líneas")).toBeVisible();
  await expect(headline.getByText(/^(En objetivo|Bajo objetivo|Pérdidas)$/)).toHaveCount(0);
  await expect(headline).not.toContainText("€");

  const figures = region(page, "Cifras clave").getByRole("definition");
  await expect(figures).toHaveText([
    "Pendiente Falta la tarifa de venta de Data Engineer",
    // A senior full time and the Data Engineer at half: 1.5 full-time seats, half of Plan A's three.
    figure("1189,96 h"),
    "1 + 1 vacante",
  ]);

  // Screen readers hear the state and what is missing as separate words.
  await expect(figures.first()).toMatchAriaSnapshot(
    `- definition: "Pendiente Falta la tarifa de venta de Data Engineer"`,
  );

  // The senior's line keeps its cost; the Data Engineer's says it has no rate.
  const categories = await categoryTable(page);
  const group = (name: string) => categories.getByRole("row").filter({ hasText: name });
  await expect(group("Senior Developer")).toContainText(figure("\\d[\\d.]* €"));
  await expect(group("Data Engineer")).toContainText("Pendiente Falta el coste");
  await expect(group("Data Engineer")).not.toContainText("€");
  await expect(
    region(page, "Cuenta de resultados").getByRole("row").filter({ hasText: "Coste de personal" }),
  ).toContainText("Pendiente Falta el coste de Data Engineer");
});

test("without a fixed price the rail keeps every cost and leaves revenue and margin undetermined", async ({
  page,
}) => {
  await page.goto(`/scenarios/${MISSING_PRICE_SCENARIO}`);

  await openNotices(page);
  await expect(notice(page, "missingPrice").locator("p")).toHaveText(
    "Falta el precio del proyecto: los ingresos y el margen quedan pendientes.",
  );
  await expect(region(page, "Margen neto").getByText("Falta el precio")).toBeVisible();

  const figures = region(page, "Cifras clave").getByRole("definition");
  await expect(figures.first()).toHaveText("Pendiente Falta el precio");
  await expect(figures.nth(1)).toHaveText(figure("793,31 h"));
  const lines = region(page, "Cuenta de resultados").getByRole("row");
  await expect(lines.filter({ hasText: "Coste total" })).toContainText(figure("24.842 €"));
  await expect(lines.filter({ hasText: "Ingresos" })).toContainText("Pendiente Falta el precio");
  await expect(lines.filter({ hasText: "Margen neto" })).toContainText("Pendiente Falta el precio");
});

test("the warnings speak English under /en", async ({ page }) => {
  const summary = (page: Page) => page.getByRole("region", { name: "Summary", exact: true });

  await page.goto(`/en/scenarios/${OVER_BUDGET_SCENARIO}`);
  await expect(
    notices(page, "Team notices").and(page.locator("[data-notice=budgetCapExceeded]")),
  ).toHaveText(figure("Revenue, €51,565, goes over the cap of €50,000."));

  await page.goto(`/en/scenarios/${MISSING_RATE_SCENARIO}`);
  await expect(notices(page, "Team notices").first().locator("p")).toHaveText(
    "Data Engineer has no cost or sell rate: the scenario cannot be chosen.",
  );
  await expect(
    summary(page).getByRole("region", { name: "Key figures" }).getByRole("definition").first(),
  ).toHaveText("Pending Missing the sell rate of Data Engineer");
});

for (const [warned, scenario] of [
  ["budget cap", OVER_BUDGET_SCENARIO],
  ["missing rate", MISSING_RATE_SCENARIO],
  ["missing price", MISSING_PRICE_SCENARIO],
] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`the ${warned} warning has no accessibility violations in the ${colorScheme} theme`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(`/scenarios/${scenario}`);
      // The one without a price has a second notice, so they fold.
      if (scenario === MISSING_PRICE_SCENARIO) await openNotices(page);
      await expect(notices(page).first()).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);

      await expectNoAxeViolations(page);
    });
  }
}

for (const access of ["full", "none"] as const) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`the rail has no accessibility violations with ${access} access in the ${colorScheme} theme`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(`/scenarios/${GUIDE_SCENARIO}${access === "none" ? "?access=none" : ""}`);
      await expect(
        region(page, access === "none" ? "Equipo y horas" : "Margen neto"),
      ).toBeVisible();
      if (access === "full") {
        // With the breakdown, staff cost by category and an info tip open, so axe checks them too.
        await categoryTable(page);
        await rail(page).getByRole("button", { name: "Qué es: Overhead" }).hover();
        await expect(page.getByRole("tooltip")).toContainText("overhead % × coste de personal");
      }
      await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);

      await expectNoAxeViolations(page);
    });
  }
}

test("at a window 1000 px wide the rail shows every amount, nothing cut off", async ({ page }) => {
  // The rail is at its narrowest, 280 px, up to a window 1272 px wide.
  await page.setViewportSize({ width: 1000, height: 750 });
  await page.goto(`/scenarios/${GUIDE_SCENARIO}`);
  await categoryTable(page);

  const statement = region(page, "Cuenta de resultados");
  await expect(statement.getByRole("row", { name: /Ingresos/ })).toContainText(figure("200.000 €"));
  // Every table ends inside the rail's padding: the rail never scrolls sideways.
  const overflow = await rail(page).evaluate((element) => {
    const end =
      element.getBoundingClientRect().right - parseFloat(getComputedStyle(element).paddingRight);
    return [...element.querySelectorAll("table")].map((table) =>
      Math.max(0, Math.round(table.getBoundingClientRect().right - end)),
    );
  });
  // The statement's opening, breakdown and closing tables, and staff cost by category.
  expect(overflow).toEqual([0, 0, 0, 0]);
  expect(await rail(page).evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  // A figure never splits: each amount of the statement sits on one line, here at the rail's
  // narrowest. Plan A has no pending line, whose reason may wrap under «Pendiente». Staff cost by
  // category folds inside the statement, but its notes are text, not amounts: leave it out.
  const lines = await statement
    .getByRole("table", { name: /^(Cuenta de resultados|Desglose del coste|Cierre de la cuenta)$/ })
    .getByRole("cell")
    .evaluateAll((cells) =>
      cells.map((cell) => {
        const range = document.createRange();
        range.selectNodeContents(cell);
        const tops = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
        return `${cell.textContent} ${tops.size}`;
      }),
    );
  expect(lines.filter((line) => !line.endsWith(" 1"))).toEqual([]);
});

test(
  "on a phone a tap opens a definition, and a tap elsewhere closes it",
  { tag: "@phone-only" },
  async ({ page }) => {
    await page.goto(`/scenarios/${GUIDE_SCENARIO}`);
    const info = rail(page).getByRole("button", { name: "Qué es: Tarifa efectiva" });
    await expectHydrated(info);

    await info.tap();
    const tip = page.getByRole("tooltip");
    await expect(tip).toBeVisible();
    // Whole on the screen, whatever the figure's place.
    const box = (await page.locator("[data-side]", { hasText: "Tarifa efectiva" }).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await expectNoAxeViolations(page);

    await rail(page).getByText("Horas efectivas", { exact: true }).first().tap();
    await expect(tip).toHaveCount(0);
  },
);
