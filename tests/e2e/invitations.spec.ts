import type { Page } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";
import { deny } from "./support/deny";
import { expectHydrated } from "./support/hydration";
import { expect, test } from "./support/signed-in";

// ADR 0015 and its amendment of 2026-11-23 (slice 4b), signed in (ADR 0012, amendment of
// 2026-11-23): the owner invites an email from the members page and copies its link; only the
// invited account finds the invitation there, accepts it once and works in the organization.
// Signed out, or as anyone else, the link leads to the page not found. Each account has an
// organization of its own holding a copy of the demo's synthetic rows. Needs the demo organization
// (`pnpm db:migrate` and `pnpm db:seed`).

const OWNERS_ORGANIZATION = "Synthetic Consulting";

async function expectAccessible(page: Page) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
}

const inviteDialog = (page: Page) => page.getByRole("dialog", { name: "Invitar a alguien" });
const madeDialog = (page: Page) => page.getByRole("dialog", { name: "Manda este enlace" });
const pending = (page: Page) => page.getByRole("region", { name: "Invitaciones pendientes" });

/** Opens «Invitar» on the members page, which must be open, unless its dialog already is. */
async function openInvite(page: Page) {
  if (await inviteDialog(page).isVisible()) return inviteDialog(page);
  const open = pending(page).getByRole("button", { name: "Invitar", exact: true });
  await expectHydrated(open);
  await open.click();
  await expect(inviteDialog(page)).toBeVisible();
  return inviteDialog(page);
}

/** Invites `email` with `role` from the members page (A-06). */
async function invite(page: Page, email: string, role: "Miembro" | "Lector") {
  const dialog = await openInvite(page);
  await dialog.getByRole("textbox", { name: "Email" }).fill(email);
  await dialog.getByRole("radio", { name: role }).check();
  await dialog.getByRole("button", { name: "Crear la invitación" }).click();
}

test("the owner invites a viewer, who alone can accept the link, once", async ({
  page,
  browser,
  database,
  signInAs,
}) => {
  const owner = await signInAs("owner");
  await database.query(`update auth.organization set name = $1 where id = $2`, [
    OWNERS_ORGANIZATION,
    owner.organizationId,
  ]);
  const invitedContext = await browser.newContext();
  const otherContext = await browser.newContext();
  const signedOutContext = await browser.newContext();
  try {
    const invited = await signInAs("member", { in: invitedContext });
    await signInAs("member", { in: otherContext });

    // The owner opens the members page from the organization page.
    await page.goto("/organization");
    await page.getByRole("link", { name: "Ver los miembros" }).click();
    await expect(page).toHaveURL(/\/organization\/members$/);
    const members = page.getByRole("region", { name: "Quién está en la organización" });
    await expect(members.getByRole("listitem")).toHaveCount(1);
    await expect(members).toContainText("Synthetic owner (tú)");
    await expect(members).toContainText(owner.email);
    await expect(members).toContainText("Propietario");

    await invite(page, invited.email, "Lector");
    // The same dialog gives the link to copy.
    const made = madeDialog(page);
    await expect(made).toContainText(`mándalo tú a ${invited.email}`);
    const link = (await made.getByText(/\/invitations\//).textContent()) ?? "";
    const path = new URL(link).pathname;
    expect(path).toMatch(/^\/invitations\/[0-9a-f-]{36}$/);
    // Headless Chromium lets a page write to the clipboard only when granted.
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await made.getByRole("button", { name: "Copiar el enlace" }).click();
    await expect(made.getByRole("button", { name: "Enlace copiado" })).toBeVisible();
    await expectAccessible(page);
    await made.getByRole("button", { name: "Hecho" }).click();
    await expect(made).toBeHidden();
    const invitation = pending(page).getByRole("listitem");
    await expect(invitation).toContainText(invited.email);
    await expect(invitation).toContainText("Lector");
    await expect(invitation).toContainText(link);

    // A refused email stays typed, and a second invitation for the same email leads to the first.
    await invite(page, "not-an-email", "Lector");
    const dialog = inviteDialog(page);
    await expect(dialog.getByRole("textbox", { name: "Email" })).toHaveAccessibleDescription(
      "Escribe un email válido.",
    );
    await expect(dialog.getByRole("textbox", { name: "Email" })).toHaveValue("not-an-email");
    await expect(dialog.getByRole("radio", { name: "Lector" })).toBeChecked();
    await expectAccessible(page);
    await invite(page, invited.email, "Miembro");
    const alert = dialog.getByRole("alert");
    await expect(alert).toContainText("Ya hay una invitación pendiente para ese email.");
    await alert.getByRole("button", { name: "Ver la invitación" }).click();
    await expect(dialog).toBeHidden();
    await expect(invitation).toBeFocused();
    await expect(pending(page).getByRole("listitem")).toHaveCount(1);

    // Signed out, and as another account, the link leads nowhere and names nothing.
    for (const context of [signedOutContext, otherContext]) {
      const stranger = await context.newPage();
      await stranger.goto(path);
      await expect(
        stranger.getByRole("heading", { level: 1, name: "No encontramos esta página" }),
      ).toBeVisible();
      await expect(stranger.locator("body")).not.toContainText(OWNERS_ORGANIZATION);
      await expect(stranger.locator("body")).not.toContainText("Synthetic owner");
      await stranger.close();
    }

    // The invited account reads the invitation and accepts it.
    const guest = await invitedContext.newPage();
    await guest.goto(path);
    await expect(
      guest.getByRole("heading", { level: 1, name: `Te invitan a ${OWNERS_ORGANIZATION}` }),
    ).toBeVisible();
    await expect(guest.getByText("Synthetic owner te invita como lector.")).toBeVisible();
    // A standalone page: no sidebar, and the line below says which account will join.
    await expect(guest.getByRole("navigation")).toHaveCount(0);
    await expect(guest.getByText(`Has entrado como ${invited.email}.`)).toBeVisible();
    // D-13: before accepting, what a viewer will see and cannot do.
    await expect(guest.getByRole("listitem")).toHaveText([
      "VerásProyectos, escenarios y equipos, sin tarifas ni costes.",
      "No podrásEditarlos.",
    ]);
    await expectAccessible(guest);
    const accept = guest.getByRole("button", { name: "Aceptar la invitación" });
    await expectHydrated(accept);

    // A request that never answers is told on the page, which keeps the button and its focus.
    await deny(guest);
    await accept.click();
    await expect(guest.getByRole("main").getByRole("alert")).toHaveText(
      "No se ha podido aceptar la invitación. Vuelve a intentarlo.",
    );
    await expect(accept).toBeFocused();
    await guest.unrouteAll();
    await accept.click();

    // It now works in the owner's organization, beside its own.
    await expect(guest).toHaveURL(/\/organization$/);
    await expect(guest.getByRole("heading", { level: 1, name: OWNERS_ORGANIZATION })).toBeVisible();
    const organizations = guest.getByRole("region", { name: "Tus organizaciones" });
    await expect(organizations.getByRole("listitem")).toHaveCount(2);
    await expectAccessible(guest);

    // As a viewer it sees the members' names and roles, without emails or invitations.
    await guest.goto("/organization/members");
    const seen = guest.getByRole("region", { name: "Quién está en la organización" });
    await expect(seen.getByRole("listitem")).toHaveCount(2);
    await expect(seen).toContainText("Synthetic member (tú)");
    await expect(seen).toContainText("Lector");
    await expect(guest.locator("main")).not.toContainText("@squadio.example");
    await expect(guest.getByRole("button", { name: "Invitar", exact: true })).toHaveCount(0);
    await expectAccessible(guest);

    // And the account goes back to working in its own organization.
    await guest.goto("/organization");
    const own = guest
      .getByRole("region", { name: "Tus organizaciones" })
      .getByRole("button", { name: "Trabajar aquí: Synthetic organization" });
    await expectHydrated(own);
    await own.click();
    await expect(
      guest.getByRole("heading", { level: 1, name: "Synthetic organization" }),
    ).toBeVisible();
    // The button went away with the switch; the keyboard keeps its place on the list.
    await expect(guest.getByRole("heading", { name: "Tus organizaciones" })).toBeFocused();

    // The link works once: from now on it says the account is a member, and opens the
    // organization, switching to it.
    await guest.goto(path);
    await expect(
      guest.getByRole("heading", { level: 1, name: `Invitación a ${OWNERS_ORGANIZATION}` }),
    ).toBeVisible();
    await expect(guest.getByText(/te invita/)).toHaveCount(0);
    const box = guest.getByRole("group", { name: "Ya eres miembro" });
    await expect(box).toHaveAccessibleDescription(
      `Ya estás en ${OWNERS_ORGANIZATION}: ábrela para trabajar en ella.`,
    );
    await expect(guest.getByRole("button", { name: "Aceptar la invitación" })).toHaveCount(0);
    await expectAccessible(guest);
    const openIt = box.getByRole("button", { name: `Abrir ${OWNERS_ORGANIZATION}` });
    await expectHydrated(openIt);
    await openIt.click();
    await expect(guest).toHaveURL(/\/organization$/);
    await expect(guest.getByRole("heading", { level: 1, name: OWNERS_ORGANIZATION })).toBeVisible();
  } finally {
    await Promise.all([invitedContext, otherContext, signedOutContext].map((c) => c.close()));
  }
});

test("the owner revokes a pending invitation", async ({ page, signInAs }) => {
  await signInAs("owner");
  await page.goto("/organization/members");

  await invite(page, `revoked-${crypto.randomUUID()}@squadio.example`, "Miembro");
  await madeDialog(page).getByRole("button", { name: "Hecho" }).click();
  await expect(pending(page).getByRole("listitem")).toHaveCount(1);
  const revoke = pending(page).getByRole("button", { name: /^Revocar la invitación a / });
  await revoke.click();

  // D-10: it asks first, starts on Cancel, and Escape keeps the invitation.
  const dialog = page.getByRole("alertdialog", { name: /^¿Revocar la invitación a / });
  await expect(dialog.getByRole("button", { name: "Cancelar" })).toBeFocused();
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(revoke).toBeFocused();

  await revoke.click();
  await dialog.getByRole("button", { name: "Revocar" }).click();

  await expect(pending(page).getByText("No hay invitaciones pendientes.")).toBeVisible();
  // Its button went away with it: the list's heading has the focus.
  await expect(page.getByRole("heading", { name: "Invitaciones pendientes" })).toBeFocused();
  await expectAccessible(page);
});

test("a member sees the members without emails, and nothing to invite", async ({
  page,
  signInAs,
}) => {
  await signInAs("member");
  await page.goto("/organization/members");

  await expect(page.getByRole("region", { name: "Quién está en la organización" })).toContainText(
    "Synthetic member (tú)",
  );
  await expect(page.locator("main")).not.toContainText("@squadio.example");
  await expect(page.getByRole("button", { name: "Invitar", exact: true })).toHaveCount(0);
  await expect(pending(page)).toHaveCount(0);
});
