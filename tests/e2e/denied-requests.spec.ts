import type { Locator, Page } from "@playwright/test";

import { copyId } from "@/lib/visitors/copy-id";

import { deny } from "./support/deny";
import { expectHydrated } from "./support/hydration";
import { expect, test } from "./support/signed-in";

// A form whose request never answers, as when the firewall denies it (the incident of 2026-12-01),
// says so where it was sent, keeps what was typed and never takes the page with it. And it is not
// spent: sent again once requests pass, it saves. Needs the demo organization (`pnpm db:migrate`
// and `pnpm db:seed`).

const PORTAL = "6d656d6f-0000-4000-8000-000000000100";
const GUIDE_SCENARIO = "6d656d6f-0000-4000-8000-000000000200";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const sheet = (page: Page) => page.getByRole("dialog");
const field = (page: Page, name: string | RegExp) => sheet(page).getByRole("textbox", { name });
const allow = (page: Page) => page.unrouteAll();

async function press(target: Locator) {
  await expectHydrated(target);
  await target.click();
}

/** The page is still the one that was open: not its error page. */
async function expectPage(page: Page, heading: string) {
  await expect(page.locator("h1").filter({ hasText: heading })).toBeVisible();
  await expect(page.locator("h1").filter({ hasText: "No se ha podido abrir" })).toHaveCount(0);
}

test("a person", async ({ page, signInAs }) => {
  await signInAs("member");
  await page.goto("/people");
  await press(button(page, "Añadir persona"));
  await deny(page);
  await field(page, "Nombre").fill("Synthetic Person");
  await sheet(page)
    .getByRole("combobox", { name: "Categoría" })
    .selectOption({ label: "DevOps Engineer" });
  await button(page, "Guardar persona").click();

  await expect(sheet(page).getByRole("alert")).toHaveText(
    "No se ha podido guardar la persona. Vuelve a intentarlo.",
  );
  await expect(field(page, "Nombre")).toHaveValue("Synthetic Person");
  await expectPage(page, "Personas");

  await allow(page);
  await button(page, "Guardar persona").click();
  await expect(sheet(page)).toBeHidden();
  await expect(
    page
      .getByRole("list", { name: "Personas" })
      .getByRole("listitem")
      .filter({ hasText: /^Synthetic Person/ }),
  ).toHaveCount(1);
});

test("a project", async ({ page, signInAs }) => {
  const { organizationId } = await signInAs("member");
  await page.goto(`/projects/${copyId(PORTAL, organizationId)}`);
  await press(button(page, "Editar proyecto"));
  await deny(page);
  await field(page, "Nombre").fill("Renamed portal");
  await button(page, "Guardar cambios").click();

  await expect(sheet(page).getByRole("alert")).toHaveText(/^No se ha podido guardar/);
  await expect(field(page, "Nombre")).toHaveValue("Renamed portal");
  await expectPage(page, "Customer portal");

  await allow(page);
  await button(page, "Guardar cambios").click();
  await expect(sheet(page)).toBeHidden();
  await expect(page.getByRole("heading", { level: 1, name: "Renamed portal" })).toBeVisible();
});

test("a new project", async ({ page, signInAs }) => {
  await signInAs("member");
  await page.goto("/projects");
  await press(button(page, "Nuevo proyecto"));
  await deny(page);
  await field(page, "Nombre").fill("Synthetic project");
  await field(page, "Cliente").fill("Synthetic client");
  await button(page, "Crear proyecto").click();

  await expect(sheet(page).getByRole("alert")).toHaveText(/^No se ha podido crear/);
  await expect(field(page, "Nombre")).toHaveValue("Synthetic project");
  await expectPage(page, "Proyectos");

  await allow(page);
  await button(page, "Crear proyecto").click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}/);
  await expect(page.getByRole("heading", { level: 1, name: "Synthetic project" })).toBeVisible();
});

test("a category", async ({ page, signInAs }) => {
  const { organizationId } = await signInAs("member");
  await page.goto(`/projects/${copyId(PORTAL, organizationId)}`);
  await page.locator("summary", { hasText: "Categorías y costes" }).click();
  await press(button(page, "Añadir categoría"));
  await deny(page);
  await field(page, "Nombre").fill("Synthetic Analyst");
  await field(page, /^Salario bruto anual/).fill("40.000");
  await field(page, /^Seguridad Social/).fill("30");
  await field(page, /^Otros costes anuales/).fill("3.000");
  await field(page, /^Tarifa de venta/).fill("50");
  await button(page, "Guardar categoría").click();

  await expect(sheet(page).getByRole("alert")).toHaveText(/^No se ha podido guardar/);
  await expect(field(page, "Nombre")).toHaveValue("Synthetic Analyst");
  await expect(field(page, /^Salario bruto anual/)).toHaveValue("40.000");
  await expectPage(page, "Customer portal");

  await allow(page);
  await button(page, "Guardar categoría").click();
  await expect(sheet(page)).toBeHidden();
  await expect(
    page
      .getByRole("table", { name: "Categorías y costes" })
      .getByRole("row", { name: /^Synthetic Analyst/ }),
  ).toBeVisible();
});

// The team's dialogs send nothing: the change is saved by the editor, which says when it cannot.
test("a change to a team", async ({ page, signInAs }) => {
  const { organizationId } = await signInAs("member");
  await page.goto(`/scenarios/${copyId(GUIDE_SCENARIO, organizationId)}?view=table`);
  const lead = page
    .getByRole("treegrid", { name: "Tabla del equipo" })
    .getByRole("row", { name: /^Tech lead[,\s]/ });
  const banner = page.getByRole("region", { name: "Datos del escenario" });
  await expectHydrated(lead);
  await deny(page);
  await lead.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Editar…" }).press("Enter");
  await field(page, "Dedicación (%)").fill("50");
  await button(page, "Guardar").click();

  await expect(sheet(page)).toBeHidden();
  await expect(
    banner.getByRole("status").getByText("No se ha podido guardar", { exact: true }),
  ).toBeVisible();
  // The change stays, to be sent again.
  await expect(lead).toContainText(/50\s%/);
  await expectPage(page, "Plan A");

  await allow(page);
  await banner.getByRole("button", { name: "Reintentar" }).click();
  await expect(banner.getByText("Guardado", { exact: true })).toBeVisible();
  await page.reload();
  await expect(lead).toContainText(/50\s%/);
});

test("a new scenario", async ({ page, signInAs }) => {
  const { organizationId } = await signInAs("member");
  await page.goto(`/projects/${copyId(PORTAL, organizationId)}`);
  await expectHydrated(button(page, "Crear escenario"));
  await deny(page);
  await button(page, "Crear escenario").click();

  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "No se ha podido crear el escenario. Vuelve a intentarlo." }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/projects\//);
  await expectPage(page, "Customer portal");

  await allow(page);
  await button(page, "Crear escenario").click();
  await expect(page).toHaveURL(/\/scenarios\/[0-9a-f-]{36}/);
});

test("a duplicate", async ({ page, signInAs }) => {
  const { organizationId } = await signInAs("member");
  await page.goto(`/projects/${copyId(PORTAL, organizationId)}`);
  await expectHydrated(button(page, "Duplicar Plan A"));
  await deny(page);
  await button(page, "Duplicar Plan A").click();

  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "No se ha podido duplicar el escenario. Vuelve a intentarlo." }),
  ).toBeVisible();
  await expectPage(page, "Customer portal");

  await allow(page);
  await button(page, "Duplicar Plan A").click();
  await expect(page.getByRole("heading", { level: 1, name: "Plan A (copia)" })).toBeVisible();
});

test("an invitation", async ({ page, signInAs }) => {
  await signInAs("owner");
  await page.goto("/organization/members");
  const open = button(page, "Invitar");
  await expectHydrated(open);
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Invitar a alguien" });
  const email = dialog.getByRole("textbox", { name: "Email" });
  const viewer = dialog.getByRole("radio", { name: "Lector" });
  const send = dialog.getByRole("button", { name: "Crear la invitación" });
  await deny(page);
  await email.fill("someone@squadio.example");
  await viewer.check();
  await send.click();

  await expect(dialog.getByRole("alert")).toHaveText(
    "No se ha podido crear la invitación. Vuelve a intentarlo.",
  );
  await expect(email).toHaveValue("someone@squadio.example");
  await expect(viewer).toBeChecked();
  await expectPage(page, "Miembros");

  await allow(page);
  await send.click();
  const made = page.getByRole("dialog", { name: "Manda este enlace" });
  await made.getByRole("button", { name: "Hecho" }).click();
  await expect(made).toBeHidden();
  await expect(
    page
      .getByRole("region", { name: "Invitaciones pendientes" })
      .getByRole("listitem")
      .filter({ hasText: "someone@squadio.example" }),
  ).toBeVisible();
});

test("a revocation", async ({ page, signInAs }) => {
  await signInAs("owner");
  await page.goto("/organization/members");
  const open = button(page, "Invitar");
  await expectHydrated(open);
  await open.click();
  const invite = page.getByRole("dialog", { name: "Invitar a alguien" });
  await invite.getByRole("textbox", { name: "Email" }).fill("revoked@squadio.example");
  await invite.getByRole("button", { name: "Crear la invitación" }).click();
  await page
    .getByRole("dialog", { name: "Manda este enlace" })
    .getByRole("button", { name: "Hecho" })
    .click();
  const pending = page.getByRole("region", { name: "Invitaciones pendientes" });
  await pending
    .getByRole("button", { name: "Revocar la invitación a revoked@squadio.example" })
    .click();
  const dialog = page.getByRole("alertdialog", {
    name: "¿Revocar la invitación a revoked@squadio.example?",
  });
  await deny(page);
  await dialog.getByRole("button", { name: "Revocar" }).click();

  await expect(dialog.getByRole("alert")).toContainText(
    "No se ha podido revocar la invitación. Vuelve a intentarlo.",
  );
  // The dialog stays open; behind it, the invitation is still pending.
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(pending.getByRole("listitem")).toHaveCount(1);

  await allow(page);
  await pending
    .getByRole("button", { name: "Revocar la invitación a revoked@squadio.example" })
    .click();
  await dialog.getByRole("button", { name: "Revocar" }).click();
  await expect(pending.getByText("No hay invitaciones pendientes.")).toBeVisible();
});

test("a change of role", async ({ page, browser, signInAs }) => {
  const owner = await signInAs("owner");
  const memberContext = await browser.newContext();
  try {
    await signInAs("member", { in: memberContext, into: owner });
    await page.goto("/organization/members");
    const list = page.getByRole("region", { name: "Quién está en la organización" });
    const row = list.getByRole("listitem").filter({ hasText: "Synthetic member" });
    const change = button(page, "Hacer lector a Synthetic member");
    await expectHydrated(change);
    await change.click();
    const dialog = page.getByRole("dialog", { name: "¿Hacer lector a Synthetic member?" });
    const confirm = dialog.getByRole("button", { name: "Hacer lector" });
    await deny(page);
    await confirm.click();

    // The refusal is read in the dialog, which stays open; behind it, the role has not changed.
    await expect(dialog.getByRole("alert")).toContainText(
      "No se ha podido guardar el cambio. Vuelve a intentarlo.",
    );
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(row).toContainText("Miembro");

    await allow(page);
    await change.click();
    await confirm.click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText("Lector");
    await expect(list.getByRole("status")).toHaveText(
      "Synthetic member ahora tiene el rol Lector.",
    );
  } finally {
    await memberContext.close();
  }
});

test("a switch of organization", async ({ page, browser, signInAs }) => {
  const ownerContext = await browser.newContext();
  try {
    const owner = await signInAs("owner", { in: ownerContext });
    const member = await signInAs("member");
    await ownerContext.newPage().then(async (ownerPage) => {
      await ownerPage.goto("/organization/members");
      const open = button(ownerPage, "Invitar");
      await expectHydrated(open);
      await open.click();
      const form = ownerPage.getByRole("dialog", { name: "Invitar a alguien" });
      await form.getByRole("textbox", { name: "Email" }).fill(member.email);
      await form.getByRole("button", { name: "Crear la invitación" }).click();
      const link = ownerPage
        .getByRole("dialog", { name: "Manda este enlace" })
        .getByText(/\/invitations\//);
      await page.goto(new URL((await link.textContent())!).pathname);
    });
    await press(button(page, "Aceptar la invitación"));
    await expect(page).toHaveURL(/\/organization$/);
    const list = page.getByRole("region", { name: "Tus organizaciones" });
    const other = list.getByRole("button", { name: /^Trabajar aquí/ });
    await expectHydrated(other);
    await deny(page);
    await other.click();

    await expect(list.getByRole("alert")).toHaveText(
      "No se ha podido cambiar de organización. Vuelve a intentarlo.",
    );
    await expect(other).toBeFocused();

    await allow(page);
    await other.click();
    await expect(page.getByRole("heading", { name: "Tus organizaciones" })).toBeFocused();
    await expect(list.getByRole("alert")).toHaveCount(0);
    expect(owner.organizationId).not.toBe(member.organizationId);
  } finally {
    await ownerContext.close();
  }
});

test("a deletion of the organization", async ({ page, signInAs }) => {
  await signInAs("owner");
  await page.goto("/organization");
  await press(button(page, "Borrar la organización…"));
  const dialog = page.getByRole("alertdialog");
  const name = dialog.getByRole("textbox");
  await name.fill("Synthetic organization");
  await deny(page);
  await dialog.getByRole("button", { name: "Borrar la organización" }).click();

  const refusal = dialog.getByRole("alert");
  await expect(refusal.getByText("No se ha borrado la organización")).toBeVisible();
  await expect(refusal).toContainText("No se ha podido borrar. Vuelve a intentarlo.");
  await expect(name).toHaveValue("Synthetic organization");
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(button(page, "Borrar la organización…")).toBeFocused();
  await expectPage(page, "Synthetic organization");
});

test("a start of an organization", async ({ page, signInAsNewcomer }) => {
  await signInAsNewcomer();
  await page.goto("/organization");
  const name = page.getByRole("textbox", { name: "Nombre de la organización" });
  await expectHydrated(name);
  await name.fill("Synthetic Consulting");
  await page.getByRole("radio", { name: "Vacía" }).check();
  await deny(page);
  await button(page, "Crear organización").click();

  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "No se ha podido crear la organización. Vuelve a intentarlo.",
  );
  await expect(name).toHaveValue("Synthetic Consulting");
  await expect(page.getByRole("radio", { name: "Vacía" })).toBeChecked();

  await allow(page);
  await button(page, "Crear organización").click();
  await expect(page).toHaveURL(/\/home$/);
});

test("a comparison", async ({ page, signInAs }) => {
  const { organizationId } = await signInAs("member");
  await page.goto(`/projects/${copyId(PORTAL, organizationId)}`);
  const tick = (name: string) => page.getByRole("checkbox", { name: `Comparar ${name}` });
  await expectHydrated(tick("Plan A"));
  await tick("Plan A").check();
  await tick("Plan B").check();
  // It is a page, not a Server Action: what is denied is the page itself.
  await page.route(/\/compare\?/, (route) =>
    route.fulfill({ status: 403, contentType: "text/plain", body: "Forbidden" }),
  );
  await button(page, "Comparar").click();
  await expect(page.getByText("Forbidden")).toBeVisible();

  await allow(page);
  await page.goBack();
  // The browser brings the ticks back as they were, and the bar says so.
  await expect(tick("Plan B")).toBeChecked();
  await expect(page.getByText("2 marcados.")).toBeVisible();
  await button(page, "Comparar").click();
  await expect(page.getByRole("table", { name: "Comparación" })).toBeVisible();
});

test("an import", async ({ page, signInAs }) => {
  await signInAs("member");
  await page.goto("/import");
  const main = page.getByRole("main");
  await expectHydrated(main.getByRole("button", { name: "Continuar" }));
  await page.getByLabel("Archivo CSV de categorías y costes").setInputFiles({
    name: "costes.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      ["categoria;salario_bruto_anual;tarifa_venta_hora", "QA Engineer;38.000;45"].join("\n"),
    ),
  });
  await main.getByRole("button", { name: "Continuar" }).click();
  await main.getByRole("button", { name: "Revisar 1 fila" }).click();
  await deny(page);
  const send = main.getByRole("button", { name: "Importar 1 categoría" });
  await send.click();

  await expect(
    main.getByRole("alert").filter({ hasText: "No se ha podido importar." }),
  ).toBeVisible();
  // The rows stay to be sent again.
  await expect(send).toBeVisible();
  await expectPage(page, "Importar desde una hoja de cálculo");

  await allow(page);
  await send.click();
  await expect(page.getByRole("heading", { name: "Categorías importadas" })).toBeFocused();
});
