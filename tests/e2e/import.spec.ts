import { readFile } from "node:fs/promises";

import type { Locator, Page } from "@playwright/test";

import { copyId } from "@/lib/visitors/copy-id";

import { expectNoAxeViolations } from "./support/axe";
import { expectHydrated } from "./support/hydration";
import { expect, test } from "./support/signed-in";

// ADR 0016 and boards 10 to 13: a member imports the organization's categories and their costs,
// then its people, from two CSV files in three steps each, reached from «Categorías y costes», or
// the people file alone from «Personas». The file is read in the browser;
// the Server Action writes every row or none. Each test signs in an account of its own, in an
// organization holding a copy of the demo's synthetic rows. Needs the demo organization
// (`pnpm db:migrate` and `pnpm db:seed`).

const PORTAL = "6d656d6f-0000-4000-8000-000000000100";

// The template's header; «Data Engineer» exists in the demo without a rate (rule k).
const FILE = [
  "categoria;salario_bruto_anual;seguridad_social_pct;otros_costes_anuales;tarifa_venta_hora;coste_hora_manual",
  "QA Engineer;38.000;;;45;",
  "Data Engineer;60.000;31;3.000;80;",
  "UX Designer;40.000;131;3.000;55;",
].join("\n");

const fileInput = (page: Page) => page.getByLabel("Archivo CSV de categorías y costes");
const primary = (page: Page, name: string | RegExp) =>
  page.getByRole("main").getByRole("button", { name });

/** The annotations under a row, which is another row (ADR 0017's checks). */
const notes = (row: Locator) => row.locator("xpath=following-sibling::tr[1]");

async function expectAccessible(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
}

test("a member imports categories from «Categorías y costes», fixing a cell on the way", async ({
  page,
  signInAs,
}) => {
  const member = await signInAs("member");
  await page.goto(`/projects/${copyId(PORTAL, member.organizationId)}`);
  // Folded under its title (ADR 0017).
  await page.locator("summary", { hasText: "Categorías y costes" }).click();
  await page.getByRole("link", { name: "Importar desde una hoja de cálculo" }).click();

  // 1. Upload.
  await expect(page).toHaveURL("/import");
  await expect(
    page.getByRole("heading", { level: 1, name: "Importar desde una hoja de cálculo" }),
  ).toBeVisible();
  await expectHydrated(primary(page, "Continuar"));
  await expect(primary(page, "Continuar")).toHaveAttribute("aria-disabled", "true");
  await expectAccessible(page);
  await fileInput(page).setInputFiles({
    name: "costes_2027.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(FILE),
  });
  await expect(page.getByRole("main").getByRole("status")).toHaveText("costes_2027.csv · 3 filas");
  await primary(page, "Continuar").click();

  // 2. Columns: the template's headers match by themselves.
  await expect(page.getByRole("heading", { name: "Empareja tus columnas" })).toBeFocused();
  await expect(page.getByRole("combobox", { name: "Columna para Categoría" })).toHaveValue("0");
  await expect(page.getByText(/Están emparejados los campos obligatorios/)).toBeVisible();
  await expectAccessible(page);
  await primary(page, "Revisar 3 filas").click();

  // 3. Review: one error, its report, and the fix in place.
  await expect(page.getByRole("heading", { name: "Revisa las filas" })).toBeFocused();
  const ux = page.getByRole("row", { name: /UX Designer/ });
  await expect(page.getByRole("status").getByText("1 fila con error")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Con error 1" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("row", { name: /QA Engineer/ })).toHaveCount(0);
  await expect(notes(ux)).toContainText("Seguridad social %: Entre 0 y 100 %.");
  await expect(primary(page, "Importar 3 categorías")).toHaveAttribute("aria-disabled", "true");
  await expectAccessible(page);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar informe de errores" }).click();
  const report = await readFile(await (await download).path(), "utf8");
  expect(report).toContain("fila;categoria");
  expect(report).toContain("4;UX Designer;40.000;131;3.000;55;");
  expect(report).not.toContain("QA Engineer");

  // With the keyboard: «Siguiente problema» goes to the cell, an input in its place (M-04), and
  // Enter keeps the fix.
  await page.getByRole("button", { name: "Siguiente problema" }).focus();
  await page.keyboard.press("Enter");
  const input = ux.getByRole("textbox", { name: "Seguridad social % de la fila 4" });
  await expect(input).toBeFocused();
  await input.fill("31");
  await page.keyboard.press("Enter");
  await expect(
    page.getByText(/2 categorías nuevas y 1 que ya existe y se actualizará/),
  ).toBeVisible();

  // No error is left: the focus goes to the step, and the fixed row stays until another tab.
  await expect(page.getByRole("heading", { name: "Revisa las filas" })).toBeFocused();
  await expect(ux).toBeVisible();
  await page.getByRole("tab", { name: /^Con aviso/ }).click();
  await expect(notes(page.getByRole("row", { name: /QA Engineer/ }))).toContainText(/plantilla/);
  await expect(ux).toHaveCount(0);

  // 4. Import.
  await primary(page, "Importar 3 categorías").click();
  await expect(page.getByRole("heading", { name: "Categorías importadas" })).toBeFocused();
  await expect(page.getByText("2 categorías creadas y 1 actualizada.")).toBeVisible();
  await expectAccessible(page);

  await page.goto(`/projects/${copyId(PORTAL, member.organizationId)}`);
  // Folded under its title (ADR 0017).
  await page.locator("summary", { hasText: "Categorías y costes" }).click();
  const costs = page.getByRole("table", { name: "Categorías y costes" });
  await expect(costs.getByRole("row", { name: /^QA Engineer/ })).toContainText(/45,00\s€\/h/);
  await expect(costs.getByRole("row", { name: /^Data Engineer/ })).toContainText("Completa");
  await expect(costs.getByRole("row", { name: /^UX Designer/ })).toContainText(/55,00\s€\/h/);
});

test("a file refused whole says why and stays on the upload", async ({ page, signInAs }) => {
  await signInAs("owner");
  await page.goto("/en/import");
  await expectHydrated(primary(page, "Continue"));
  await page.getByLabel("CSV file of categories and costs").setInputFiles({
    name: "categories.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("category"),
  });
  // M-01: the refusal takes the drop box's place, with what to do and a button to choose another.
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    /^categories\.csv could not be read.*only has its header row/,
  );
  await expect(primary(page, "Choose another")).toBeVisible();
  await expect(primary(page, "Continue")).toHaveAttribute("aria-disabled", "true");
  await expectAccessible(page);
});

/** Both files' progress, over the file's own content at every width. */
const progress = (page: Page) => page.getByRole("group", { name: "Archivos" });
/** The files themselves, not the steps of the one under way. */
const progressFiles = (page: Page) => progress(page).locator("> ol > li");
const boxOf = async (locator: Locator) => (await locator.boundingBox())!;

/** Only the file under way draws its steps: beside its name, whose state is over it. */
async function expectCompactProgress(page: Page) {
  await expect(progressFiles(page)).toHaveText([
    /^En curso · ArchivoCategorías y costes/,
    /^DespuésPersonas$/,
  ]);
  const steps = progress(page).getByRole("list", {
    name: "Pasos de la importación: Categorías y costes",
  });
  await expect(steps.getByRole("listitem")).toHaveText(["1Archivo", "2Columnas", "3Revisar"]);
  const name = await boxOf(progress(page).getByText("Categorías y costes", { exact: true }));
  const state = await boxOf(progress(page).getByText("En curso · Archivo"));
  const list = await boxOf(steps);
  expect(state.y).toBeLessThan(name.y);
  expect(list.x).toBeGreaterThan(name.x + name.width);
  const drop = await boxOf(page.getByText("Arrastra aquí tu CSV de categorías y costes"));
  const all = await boxOf(progress(page));
  expect(all.y + all.height).toBeLessThan(drop.y);
}

test("on a desk the two files' progress stands side by side over the file", async ({
  page,
  signInAs,
}) => {
  await signInAs("owner");
  await page.goto("/import");
  await expectHydrated(primary(page, "Continuar"));
  await expectCompactProgress(page);
  const [first, second] = await progressFiles(page).all();
  expect((await boxOf(first!)).y).toBe((await boxOf(second!)).y);
});

test(
  "on a phone the two files' progress takes two short rows",
  { tag: "@phone-only" },
  async ({ page, signInAs }) => {
    await signInAs("owner");
    await page.goto("/import");
    await expectHydrated(primary(page, "Continuar"));
    await expectCompactProgress(page);
    const [first, second] = await progressFiles(page).all();
    expect((await boxOf(second!)).y).toBeGreaterThan((await boxOf(first!)).y);
    // Nothing overflows the phone.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await expectAccessible(page);
  },
);

test("a viewer is not offered the import", async ({ page, signInAs }) => {
  const viewer = await signInAs("viewer");
  await page.goto(`/projects/${copyId(PORTAL, viewer.organizationId)}`);
  await expect(page.getByRole("heading", { level: 1, name: "Customer portal" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Importar/ })).toHaveCount(0);

  await page.goto("/import");
  await expect(
    page.getByRole("heading", { level: 1, name: "No puedes importar en esta organización" }),
  ).toBeVisible();
  await expect(page.getByLabel("Archivo CSV de categorías y costes")).toHaveCount(0);
});

test("a visitor of the demo is not offered the import", async ({ page }) => {
  await page.goto(`/projects/${PORTAL}`);
  const costs = page.locator("summary", { hasText: "Categorías y costes" });
  await costs.click();
  await expect(page.getByRole("table", { name: "Categorías y costes" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Importar/ })).toHaveCount(0);

  await page.goto("/import");
  await expect(
    page.getByRole("heading", { level: 1, name: "No puedes importar en esta organización" }),
  ).toBeVisible();
});

// Board 13. The demo's «Senior Developer 1» is updated by name; «Cloud Architect» does not exist,
// so it is created without a rate (rule k). The salary column is left out and never sent.
const PEOPLE = [
  "nombre;categoria;jornada_semanal;area;salario",
  "senior developer 1;QA Engineer;32,5;;41000",
  "Persona 20;QA Engineer;;Calidad;38000",
  "Persona 21;Cloud Architect;40;;45000",
].join("\n");

// The people list (ADR 0017): one item per person, its name first.
const peopleList = (page: Page) => page.getByRole("list", { name: "Personas" });
const person = (page: Page, name: RegExp) =>
  peopleList(page).getByRole("listitem").filter({ hasText: name });

test("a member imports the people after the categories, as the second file", async ({
  page,
  signInAs,
}) => {
  await signInAs("member");
  await page.goto("/import");
  await expectHydrated(primary(page, "Continuar"));
  await fileInput(page).setInputFiles({
    name: "costes.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      ["categoria;salario_bruto_anual;tarifa_venta_hora", "QA Engineer;38.000;45"].join("\n"),
    ),
  });
  await primary(page, "Continuar").click();
  await primary(page, "Revisar 1 fila").click();
  await primary(page, "Importar 1 categoría").click();
  await page.getByRole("button", { name: "Continuar con personas" }).click();

  // The people file, said to follow the categories.
  await expect(page.getByRole("heading", { name: "Sube tu archivo" })).toBeFocused();
  await expect(page.getByRole("heading", { name: "Sube tu archivo" })).toHaveAccessibleDescription(
    "1 categoría importada. Ahora las personas.",
  );
  await expect(progressFiles(page)).toHaveText([
    /^Importado · 1 categoríaCategorías y costes$/,
    /^En curso · ArchivoPersonas/,
  ]);
  await expectAccessible(page);
  await page.getByLabel("Archivo CSV de personas").setInputFiles({
    name: "equipo.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(PEOPLE),
  });
  await primary(page, "Continuar").click();
  await expect(
    page.getByText("La columna salario no se usa: no sale de tu navegador."),
  ).toBeVisible();
  await primary(page, "Revisar 3 filas").click();

  const cloud = page.getByRole("row", { name: /Persona 21/ });
  await expect(notes(cloud)).toContainText("No existe: se creará con coste Pendiente.");
  await expect(
    page.getByText(
      "2 personas nuevas, 1 que ya existe y se actualizará y 1 categoría nueva, sin coste.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("main")).not.toContainText("41000");
  await expectAccessible(page);

  await primary(page, "Importar 3 personas").click();
  await expect(page.getByRole("heading", { name: "Personas importadas" })).toBeFocused();
  await expect(page.getByText("2 personas creadas y 1 actualizada.")).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("link", { name: "Ir a personas" }).click();
  // Keeps the existing spelling; an empty cell keeps the area.
  const senior = person(page, /^Senior Developer 1/);
  await expect(senior).toContainText("QA Engineer");
  await expect(senior).toContainText(/32,5\sh\/sem/);
  await expect(person(page, /^Persona 20/)).toContainText("Calidad");
  await expect(person(page, /^Persona 21/)).toContainText("Cloud Architect");
});

test("an owner imports the people alone from «Personas», fixing a repeated name", async ({
  page,
  signInAs,
}) => {
  await signInAs("owner");
  await page.goto("/people");
  await page.getByRole("link", { name: "Importar desde una hoja de cálculo" }).click();

  await expect(page).toHaveURL("/import?file=people");
  await expectHydrated(primary(page, "Continuar"));
  await expect(page.getByRole("button", { name: "Descargar plantilla de personas" })).toBeVisible();
  await page.getByLabel("Archivo CSV de personas").setInputFiles({
    name: "equipo.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      ["nombre;categoria", "Persona 30;Senior Developer", "persona 30;Senior Developer"].join("\n"),
    ),
  });
  await primary(page, "Continuar").click();
  await primary(page, "Revisar 2 filas").click();

  const repeated = page.getByRole("row", { name: /persona 30/ });
  await expect(notes(repeated)).toContainText("Repite la fila 2.");
  await expect(primary(page, "Importar 2 personas")).toHaveAttribute("aria-disabled", "true");

  const input = repeated.getByRole("textbox", { name: "Nombre de la fila 3" });
  await input.focus();
  await input.fill("Persona 31");
  await page.keyboard.press("Enter");
  await primary(page, "Importar 2 personas").click();
  await expect(page.getByRole("heading", { name: "Personas importadas" })).toBeFocused();

  await page.goto("/people");
  await expect(person(page, /^Persona 3[01]/)).toHaveCount(2);
});

test("a viewer is not offered the people import", async ({ page, signInAs }) => {
  await signInAs("viewer");
  await page.goto("/people");
  await expect(peopleList(page)).toBeVisible();
  await expect(page.getByRole("link", { name: /hoja de cálculo/ })).toHaveCount(0);

  await page.goto("/import?file=people");
  await expect(
    page.getByRole("heading", { level: 1, name: "No puedes importar en esta organización" }),
  ).toBeVisible();
  await expect(page.getByLabel("Archivo CSV de personas")).toHaveCount(0);
});
