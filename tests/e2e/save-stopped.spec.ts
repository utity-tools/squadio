import type { BrowserContext, Page } from "@playwright/test";

import { copyId } from "@/lib/visitors/copy-id";

import { expectNoAxeViolations } from "./support/axe";
import { deny } from "./support/deny";
import { GUIDE_SCENARIO, banner, node, remove } from "./support/empty-team";
import { expectHydrated } from "./support/hydration";
import { expect, test } from "./support/signed-in";

// The design system's D-14, signed in: a member edits their organization's copy of the guide
// scenario. When saving stops for good, the window says what is safe and what is lost; a request
// that fails is not a stop, and the header keeps its retry.

async function openTree(context: BrowserContext, scenarioId: string): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`/scenarios/${scenarioId}?view=tree`);
  await expectHydrated(node(page, "Project manager"));
  return page;
}

const saved = (page: Page) => expect(banner(page).getByText("Guardado")).toBeVisible();

test("a member's tab that saved, then fell behind, says what is safe and what is lost", async ({
  context,
  signInAs,
}) => {
  const { organizationId } = await signInAs("member");
  const scenario = copyId(GUIDE_SCENARIO, organizationId);

  // The first tab saves, then a second one opens on that version and saves after it.
  const behind = await openTree(context, scenario);
  await remove(behind, "Tech lead");
  await saved(behind);
  const ahead = await openTree(context, scenario);
  await remove(ahead, "Frontend developer");
  await saved(ahead);

  await remove(behind, "DevOps engineer");
  const dialog = behind.getByRole("alertdialog", { name: "Esta página ya no puede guardar" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleDescription("El escenario ha cambiado en otra pestaña.");
  await expect(dialog.getByRole("listitem")).toHaveText([
    /^A salvoTodo lo guardado hasta las \d{1,2}:\d{2}\.$/,
    "Se pierdeTu último cambio, al recargar.",
  ]);
  const reload = dialog.getByRole("button", { name: "Recargar la página" });
  await expect(reload).toBeFocused();
  for (const colorScheme of ["light", "dark"] as const) {
    await behind.emulateMedia({ colorScheme });
    await expect(behind.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(behind);
  }

  // The reload shows what the other tab saved, and loses the step this one could not.
  await reload.click();
  await expect(node(behind, "Project manager")).toBeVisible();
  await expect(node(behind, "Frontend developer")).toHaveCount(0);
  await expect(node(behind, "DevOps engineer")).toBeVisible();
});

test("a member's failed save is no stop: the header offers a retry, which saves", async ({
  page,
  signInAs,
}) => {
  const { organizationId } = await signInAs("member");
  await page.goto(`/scenarios/${copyId(GUIDE_SCENARIO, organizationId)}?view=tree`);
  await expectHydrated(node(page, "Project manager"));

  await deny(page);
  await remove(page, "Tech lead");
  await expect(
    banner(page).getByRole("status").getByText("No se ha podido guardar", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);

  await page.unrouteAll();
  await banner(page).getByRole("button", { name: "Reintentar" }).click();
  await saved(page);
  await page.reload();
  await expect(node(page, "Project manager")).toBeVisible();
  await expect(node(page, "Tech lead")).toHaveCount(0);
});
