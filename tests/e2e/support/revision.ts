import { type Locator, type Page, expect } from "@playwright/test";

/** The confirmation of «Guardar revisión» (the design system's D-05), for the revision it names. */
export const revisionDialog = (page: Page, number?: number) =>
  page.getByRole("dialog", {
    name: number === undefined ? /^Guardar la revisión \d+$/ : `Guardar la revisión ${number}`,
  });

/**
 * Saves a revision with `button`, «Guardar revisión»: it first reads the latest revision, then asks
 * to confirm the one it would make, `number` when given.
 */
export async function confirmRevision(page: Page, button: Locator, number?: number) {
  await button.click();
  const dialog = revisionDialog(page, number);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /^Guardar la revisión \d+$/ }).click();
}
