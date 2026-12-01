import type { Page } from "@playwright/test";

import { expect } from "@playwright/test";

import { expectHydrated } from "./support/hydration";
import { test } from "./support/signed-in";

// What an action says about its result (ADR 0017): a toast that outlives the page that said it, and
// an error in its place when the request never answers, as when the firewall denies it.

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Denies every Server Action, as Vercel's firewall does, from now on. */
const deny = (page: Page) =>
  page.route("**/*", (route) =>
    route.request().method() === "POST" && route.request().headers()["next-action"]
      ? route.fulfill({ status: 403, contentType: "text/plain", body: "Forbidden" })
      : route.fallback(),
  );

async function createProject(page: Page, name: string) {
  await page.goto("/projects");
  await expectHydrated(page.getByRole("button", { name: /^(Nuevo|Crear) proyecto$/ }).first());
  await page
    .getByRole("button", { name: /^(Nuevo|Crear) proyecto$/ })
    .first()
    .click();
  await page.getByRole("textbox", { name: "Nombre" }).fill(name);
  await page.getByRole("textbox", { name: "Cliente" }).fill("Synthetic Bank");
  await page.getByRole("dialog").getByRole("button", { name: "Crear proyecto" }).click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);
}

test("creating a project says so on the project's own page", async ({ page, signInAs }) => {
  await signInAs("owner");
  await createProject(page, "Client portal");

  await expect(page.locator("[data-slot=toast]")).toContainText("Proyecto «Client portal» creado");
  await expect(page.getByRole("heading", { level: 1, name: "Client portal" })).toBeVisible();
});

test("a project that could not be sent keeps the form, with what was typed", async ({
  page,
  signInAs,
}) => {
  await signInAs("owner");
  await createProject(page, "Client portal");
  await deny(page);
  await page.reload();
  await expectHydrated(button(page, "Editar proyecto"));
  await button(page, "Editar proyecto").click();
  await page.getByRole("textbox", { name: "Nombre" }).fill("Another name");
  await button(page, "Guardar cambios").click();

  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Nombre" })).toHaveValue("Another name");
});

test("an account whose delete was denied is told so, and stays on its page", async ({
  page,
  signInAs,
}) => {
  await signInAs("viewer");
  await page.goto("/organization");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await deny(page);
  const open = page.getByRole("button", { name: "Borrar tu cuenta…" });
  if (!(await open.isVisible())) await page.locator("summary").last().click();
  await expectHydrated(open);
  await open.click();
  await button(page, "Borrar mi cuenta").click();

  await expect(page.getByRole("alertdialog").getByRole("alert")).toHaveText(
    "No se ha podido borrar. Vuelve a intentarlo.",
  );
});
