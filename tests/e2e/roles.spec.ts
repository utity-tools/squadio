import type { Page } from "@playwright/test";

import { copyId } from "@/lib/visitors/copy-id";

import { expectNoAxeViolations } from "./support/axe";
import { expectHydrated } from "./support/hydration";
import { openNotices } from "./support/scenario-card";
import { expect, test } from "./support/signed-in";

// ADR 0015 and its amendment of 2026-11-23, signed in (ADR 0012, amendment of 2026-11-23): a
// viewer reads a scenario locked, with nothing to edit and no money; a member edits it; only the
// owner is offered the organization's deletion. Each test signs in an account of its own, in an
// organization of its own holding a copy of the demo's synthetic rows. Needs the demo organization
// (`pnpm db:migrate` and `pnpm db:seed`).

// The demo's guide scenario, a draft: the project manager has the tech lead under them.
const GUIDE_SCENARIO = "6d656d6f-0000-4000-8000-000000000200";

const details = (page: Page) => page.getByRole("region", { name: "Datos del escenario" });
const tree = (page: Page) => page.getByRole("application", { name: "Árbol del equipo" });
const node = (page: Page, name: string) =>
  tree(page).getByRole("button", { name: new RegExp(`^${name}\\s*,`) });
const deleteOrganization = (page: Page) =>
  page.getByRole("button", { name: "Borrar la organización…" });
const deleteAccount = (page: Page) => page.getByRole("button", { name: "Borrar tu cuenta…" });

async function expectAccessible(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
}

/** Opens the organization's copy of the guide scenario as a tree, hydrated. */
async function openGuide(page: Page, organizationId: string) {
  await page.goto(`/scenarios/${copyId(GUIDE_SCENARIO, organizationId)}?view=tree`);
  await expect(node(page, "Project manager")).toBeVisible();
  await expectHydrated(node(page, "Project manager"));
}

test("a viewer reads a scenario locked, with nothing to edit and no money", async ({
  page,
  signInAs,
}) => {
  const viewer = await signInAs("viewer");

  await openGuide(page, viewer.organizationId);

  await openNotices(page);
  await expect(page.getByText("Solo lectura: tu rol es de lector.")).toBeVisible();
  await expect(node(page, "Tech lead")).toBeVisible();
  // Nothing to do but hide the card's panel (ADR 0017).
  await expect(details(page).getByRole("button")).toHaveText([""]);
  await expect(details(page).getByRole("button", { name: "Ocultar el panel" })).toBeVisible();
  await node(page, "Tech lead").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Quitar del equipo" })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("€");
  await expectAccessible(page);
});

test("a member edits the scenario, and the edit is saved in their organization", async ({
  page,
  signInAs,
}) => {
  const member = await signInAs("member");
  await openGuide(page, member.organizationId);
  const scenario = page.url();
  await expect(page.getByRole("region", { name: "Resumen", exact: true })).toContainText("€");

  await node(page, "Tech lead").focus();
  await page.keyboard.press("Enter");
  const remove = page.getByRole("menu").getByRole("menuitem", { name: "Quitar del equipo" });
  await expect(page.getByRole("menu").getByRole("menuitem").first()).toBeFocused();
  // The menu moves focus a frame after each key: End goes straight to the last item.
  await page.keyboard.press("End");
  await expect(remove).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(node(page, "Tech lead")).toHaveCount(0);
  await expect(details(page).getByText("Guardado")).toBeVisible();

  // A member's scenario is the organization's own: no visitor's copy, and the edit stays.
  expect(page.url()).toBe(scenario);
  await page.reload();
  await expect(node(page, "Project manager")).toBeVisible();
  await expect(node(page, "Tech lead")).toHaveCount(0);
});

test("only the owner is offered the organization's deletion", async ({ page, signInAs }) => {
  await signInAs("owner");
  await page.goto("/organization");
  await expect(deleteOrganization(page)).toBeVisible();
  await expect(deleteAccount(page)).toBeVisible();
  await expectAccessible(page);
});

for (const role of ["member", "viewer"] as const) {
  test(`a ${role} can delete their account, not the organization`, async ({ page, signInAs }) => {
    await signInAs(role);
    await page.goto("/organization");
    await expect(deleteAccount(page)).toBeVisible();
    await expect(deleteOrganization(page)).toHaveCount(0);
    await expectAccessible(page);
  });
}

for (const [path, name] of [
  ["/organization", "Borrar la organización…"],
  ["/organization/members", "Invitar"],
] as const) {
  test(`${path} fits a phone, with 1 rem at each side`, async ({ page, signInAs }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAs("owner");
    await page.goto(path);
    await expect(page.getByRole("button", { name })).toBeVisible();
    // The page's own bar: the way back, where there is one, then the title (ADR 0019).
    const bar = page.getByRole("main").locator("header").first();
    expect((await bar.boundingBox())!.x).toBe(16);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    await expectAccessible(page);
  });
}

test("the owner deletes the organization, told what it takes, once its name is typed", async ({
  page,
  signInAs,
}) => {
  await signInAs("owner");
  await page.goto("/organization");
  await expectHydrated(deleteOrganization(page));
  await deleteOrganization(page).click();

  const dialog = page.getByRole("alertdialog", { name: "¿Borrar Synthetic organization?" });
  const name = dialog.getByRole("textbox", {
    name: "Escribe «Synthetic organization» para confirmar",
  });
  await expect(name).toBeFocused();
  await expect(dialog.getByRole("listitem")).toHaveText([
    /^Se borra\s*\d+ proyectos?, \d+ escenarios? y sus revisiones\.$/,
    /^Se borra\s*\d+ personas?, \d+ categorías? y sus costes\.$/,
    /^Conserva\s*Tu cuenta y tus otras organizaciones\.$/,
  ]);
  await expectAccessible(page);

  await page.keyboard.type("Synthetic organization");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { level: 1, name: "Empieza tu organización" }),
  ).toBeVisible();
});

test("on a phone a setting's button takes the row, and on a laptop it stays at its end", async ({
  page,
  signInAs,
}) => {
  await signInAs("owner");
  await page.goto("/organization");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(deleteOrganization(page)).toBeVisible();
  // 390 less the page's and the row's margins and the box's hairlines.
  expect((await deleteOrganization(page).boundingBox())!.width).toBe(390 - 4 * 16 - 2);

  await page.setViewportSize({ width: 1440, height: 900 });
  const title = page.getByRole("heading", { level: 3, name: "Borrar la organización" });
  const row = (await title.boundingBox())!;
  const open = (await deleteOrganization(page).boundingBox())!;
  expect(open.x).toBeGreaterThan(row.x + 400);
  expect(open.width).toBeLessThan(300);
});
