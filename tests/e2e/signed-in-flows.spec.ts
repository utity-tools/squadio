import type { Page } from "@playwright/test";

import { copyId } from "@/lib/visitors/copy-id";

import { expectNoAxeViolations } from "./support/axe";
import { expectHydrated } from "./support/hydration";
import { confirmRevision } from "./support/revision";
import { historySteps, openHistory } from "./support/scenario-card";
import { expect, test } from "./support/signed-in";

// The main flows of a signed-in member (ADR 0012, amendment of 2026-11-23), each read back after a
// reload: people, categories, a project, its scenarios and their revisions. Each test signs in an
// account of its own, in an organization holding a copy of the demo's synthetic rows. Needs the
// demo organization (`pnpm db:migrate` and `pnpm db:seed`).

const demoId = (n: number) => `6d656d6f-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PORTAL = demoId(100);
const GUIDE_SCENARIO = demoId(200);

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const sheet = (page: Page) => page.getByRole("dialog");
const field = (page: Page, name: string | RegExp) => sheet(page).getByRole("textbox", { name });
const toast = (page: Page) => page.locator("[data-slot=toast]");
const person = (page: Page, name: string) =>
  page
    .getByRole("list", { name: "Personas" })
    .getByRole("listitem")
    .filter({ hasText: new RegExp(`^${name}`) });
const banner = (page: Page) => page.getByRole("region", { name: "Datos del escenario" });

/** A row of the team's table, by the role in its first cell. */
const teamRow = (page: Page, role: string) =>
  page
    .getByRole("treegrid", { name: "Tabla del equipo" })
    .getByRole("row", { name: new RegExp(`^${role}[,\\s]`) });

/** Opens one of a row's actions with the keyboard. */
async function openFromMenu(page: Page, role: string, item: string) {
  await teamRow(page, role).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: item }).press("Enter");
  await expect(sheet(page)).toBeVisible();
}

/** Presses a button once its handlers run. */
async function press(page: Page, name: string) {
  await expectHydrated(button(page, name));
  await button(page, name).click();
}

test("a member adds a person, then edits them", async ({ page, signInAs }) => {
  await signInAs("member");
  await page.goto("/people");
  await press(page, "Añadir persona");
  await field(page, "Nombre").fill("Synthetic Person");
  await sheet(page)
    .getByRole("combobox", { name: "Categoría" })
    .selectOption({ label: "DevOps Engineer" });
  await field(page, /^Jornada/).fill("32,5");
  await button(page, "Guardar persona").click();

  await expect(sheet(page)).toBeHidden();
  await expect(toast(page)).toContainText("Persona «Synthetic Person» guardada");
  await expect(person(page, "Synthetic Person")).toContainText(/32,5\sh\/sem/);

  await press(page, "Editar Synthetic Person");
  await expect(field(page, "Nombre")).toHaveValue("Synthetic Person");
  await field(page, /^Jornada/).fill("20");
  await field(page, /^Área/).fill("Plataforma");
  await button(page, "Guardar persona").click();

  await expect(sheet(page)).toBeHidden();
  await page.reload();
  await expect(person(page, "Synthetic Person")).toHaveCount(1);
  await expect(person(page, "Synthetic Person")).toContainText(/20\sh\/sem/);
  await expect(person(page, "Synthetic Person")).toContainText("Plataforma");
});

test("a member adds a category with its cost, then changes its sell rate", async ({
  page,
  signInAs,
}) => {
  const { organizationId } = await signInAs("member");
  const project = `/projects/${copyId(PORTAL, organizationId)}`;
  const costs = page.getByRole("table", { name: "Categorías y costes" });
  const row = costs.getByRole("row", { name: /^Synthetic Analyst/ });
  const unfold = () => page.locator("summary", { hasText: "Categorías y costes" }).click();

  await page.goto(project);
  await unfold();
  await press(page, "Añadir categoría");
  await field(page, "Nombre").fill("Synthetic Analyst");
  await field(page, /^Salario bruto anual/).fill("40.000");
  await field(page, /^Seguridad Social/).fill("30");
  await field(page, /^Otros costes anuales/).fill("3.000");
  await field(page, /^Tarifa de venta/).fill("50");
  // 55.000 € ÷ Config's 1.550 h, before saving.
  await expect(sheet(page).getByText(/^35,48\s€\/h$/)).toBeVisible();
  await button(page, "Guardar categoría").click();

  await expect(sheet(page)).toBeHidden();
  await expect(toast(page)).toContainText("Categoría «Synthetic Analyst» guardada");
  // 40.000 € + 30 % + 3.000 €.
  await expect(row).toContainText(/55\.000\s€/);
  await expect(row).toContainText(/50,00\s€\/h/);

  await press(page, "Editar Synthetic Analyst");
  await field(page, /^Tarifa de venta/).fill("62,50");
  await button(page, "Guardar categoría").click();

  await expect(sheet(page)).toBeHidden();
  await page.reload();
  await unfold();
  await expect(row).toContainText(/55\.000\s€/);
  await expect(row).toContainText(/62,50\s€\/h/);
});

// P-04: the fields scroll, the footer stays. Short windows, as with a phone's keyboard open.
for (const [name, viewport] of [
  ["a phone", { width: 390, height: 600 }],
  ["a laptop", { width: 1280, height: 480 }],
] as const) {
  test(`on ${name} every form keeps its buttons in view`, async ({ page, signInAs }) => {
    await page.setViewportSize(viewport);
    const { organizationId } = await signInAs("member");
    const project = `/projects/${copyId(PORTAL, organizationId)}`;
    for (const [path, open, save] of [
      ["/people", "Añadir persona", "Guardar persona"],
      [project, "Editar proyecto", "Guardar cambios"],
      [project, "Añadir categoría", "Guardar categoría"],
    ] as const) {
      await page.goto(path);
      if (open === "Añadir categoría") {
        await page.locator("summary", { hasText: "Categorías y costes" }).click();
      }
      await press(page, open);
      await expect(field(page, "Nombre")).toBeFocused();
      await expect(sheet(page).getByRole("button", { name: save })).toBeInViewport({ ratio: 1 });
      await expectNoAxeViolations(page);

      const last = sheet(page).locator("form input, form textarea").last();
      await last.scrollIntoViewIfNeeded();
      await expect(sheet(page).getByRole("button", { name: save })).toBeInViewport({ ratio: 1 });
      // Both buttons on one line in the side panel; on a phone each takes the whole width.
      const cancel = await sheet(page).getByRole("button", { name: "Cancelar" }).boundingBox();
      const submit = await sheet(page).getByRole("button", { name: save }).boundingBox();
      if (name === "a phone") expect(submit!.width).toBeGreaterThan(340);
      else expect(Math.abs(submit!.y - cancel!.y)).toBeLessThan(2);
      expect((await sheet(page).boundingBox())!.width).toBe(name === "a phone" ? 390 : 440);
    }
  });
}

// The same in the team's dialogs, which the editor has from a laptop's width.
test("on a laptop the team's dialogs keep their buttons in view", async ({ page, signInAs }) => {
  await page.setViewportSize({ width: 1280, height: 480 });
  const { organizationId } = await signInAs("member");
  await page.goto(`/scenarios/${copyId(GUIDE_SCENARIO, organizationId)}?view=table`);
  const lead = teamRow(page, "Tech lead");
  await expectHydrated(lead);
  for (const [item, submit] of [
    ["Añadir a su cargo…", "Añadir"],
    ["Editar…", "Guardar"],
    ["Mover a…", "Mover"],
  ] as const) {
    await openFromMenu(page, "Tech lead", item);
    const cancel = sheet(page).getByRole("button", { name: "Cancelar" });
    const send = sheet(page).getByRole("button", { name: submit, exact: true });
    await expect(send).toBeInViewport({ ratio: 1 });
    await sheet(page).locator("form :is(input, select)").last().scrollIntoViewIfNeeded();
    await expect(send).toBeInViewport({ ratio: 1 });
    expect(Math.abs((await send.boundingBox())!.y - (await cancel.boundingBox())!.y)).toBeLessThan(
      2,
    );
    await expectNoAxeViolations(page);
    await cancel.click();
    await expect(lead).toBeFocused();
  }
});

test("a member adds someone to a team, edits and moves them", async ({ page, signInAs }) => {
  const { organizationId } = await signInAs("member");
  await page.goto(`/scenarios/${copyId(GUIDE_SCENARIO, organizationId)}?view=table`);
  await expectHydrated(teamRow(page, "Tech lead"));

  await openFromMenu(page, "Tech lead", "Añadir a su cargo…");
  const who = sheet(page).getByRole("radiogroup", { name: "Persona o vacante" });
  // Each person says how busy they are today.
  const listed = who.getByRole("radio", { name: /, ocupación hoy: \d+\s%$/ });
  expect(await listed.count()).toBeGreaterThan(0);
  const name = (await listed.last().getAttribute("aria-label"))!.split(",")[0]!;
  await who.getByText(name, { exact: true }).click();
  await expect(listed.last()).toBeChecked();
  await field(page, "Rol en el proyecto").fill("Synthetic role");
  await button(page, "Añadir").click();

  await expect(sheet(page)).toBeHidden();
  const added = teamRow(page, "Synthetic role");
  await expect(added).toBeFocused();
  await expect(added).toContainText(name);

  await openFromMenu(page, "Synthetic role", "Editar…");
  await field(page, "Dedicación (%)").fill("50");
  await field(page, "Horas semanales").fill("32,5");
  await button(page, "Guardar").click();
  await expect(sheet(page)).toBeHidden();

  await openFromMenu(page, "Synthetic role", "Mover a…");
  await sheet(page)
    .getByRole("combobox", { name: "Depende de" })
    .selectOption({ label: "Nadie (encabeza el equipo)" });
  await button(page, "Mover").click();
  await expect(added).toHaveAttribute("aria-level", "1");
  await expect(banner(page).getByText("Guardado", { exact: true })).toBeVisible();

  await page.reload();
  await expect(added).toHaveAttribute("aria-level", "1");
  await expect(added).toContainText(name);
  await expect(added).toContainText(/50\s%/);
  // The weekly hours left the table (E-07): the edit dialog keeps them.
  await openFromMenu(page, "Synthetic role", "Editar…");
  await expect(field(page, "Horas semanales")).toHaveValue("32,5");
});

test("a member renames a project, and its name stays", async ({ page, signInAs }) => {
  const { organizationId } = await signInAs("member");
  await page.goto(`/projects/${copyId(PORTAL, organizationId)}`);
  await press(page, "Editar proyecto");
  await field(page, "Nombre").fill("Renamed portal");
  await button(page, "Guardar cambios").click();

  await expect(sheet(page)).toBeHidden();
  const heading = page.getByRole("heading", { level: 1, name: "Renamed portal" });
  await expect(heading).toBeVisible();
  await page.reload();
  await expect(heading).toBeVisible();
});

test("a member creates a scenario, which the project then lists", async ({ page, signInAs }) => {
  const { organizationId } = await signInAs("member");
  const project = `/projects/${copyId(PORTAL, organizationId)}`;
  await page.goto(project);
  const scenarios = page.getByRole("region", { name: "Escenarios" });
  const listed = scenarios.getByRole("link", { name: /^(Plan|Escenario) / });
  await expect(scenarios.getByRole("link", { name: "Plan A", exact: true })).toBeVisible();
  const before = await listed.count();
  await press(page, "Crear escenario");

  await expect(page).toHaveURL(/\/scenarios\/[0-9a-f-]{36}/);
  const name = await page.getByRole("heading", { level: 1 }).innerText();
  await page.goto(project);
  await expect(scenarios.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(listed).toHaveCount(before + 1);
});

test("a member duplicates their scenario and saves a revision of the copy", async ({
  page,
  signInAs,
}) => {
  const { organizationId } = await signInAs("member");
  await page.goto(`/scenarios/${copyId(GUIDE_SCENARIO, organizationId)}`);
  const duplicate = banner(page).getByRole("button", { name: "Duplicar" });
  await expectHydrated(duplicate);
  await duplicate.click();

  const heading = page.getByRole("heading", { level: 1, name: "Plan A (copia)" });
  await expect(heading).toBeVisible();
  const save = banner(page).getByRole("button", { name: "Guardar revisión" });
  await expectHydrated(save);
  await confirmRevision(page, save, 1);

  await expect(banner(page).getByRole("status").filter({ hasText: "Revisión" })).toHaveText(
    "Revisión 1 guardada",
  );
  await page.reload();
  await expect(heading).toBeVisible();
  await openHistory(page);
  // The author's name, not «visitante».
  await expect(historySteps(page).first()).toContainText("Synthetic member guardó la revisión 1");
});
