import { expect, test } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";

// E2E runs with sign-up off, as production does until the owner's processing review (ADR 0012).
// The open state, which needs GitHub or Google, is covered by unit and database tests.

test("with sign-up off, the sign-in page offers the demo and no provider", async ({ page }) => {
  await page.goto("/sign-in");

  await expect(page).toHaveTitle("Entrar · Squadio");
  await expect(page.getByRole("heading", { level: 1, name: "Entrar en Squadio" })).toBeVisible();
  await expect(page.getByText(/Todavía no se puede entrar con una cuenta/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Continuar con/ })).toHaveCount(0);

  await page.getByRole("link", { name: "Probar la demo" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Plan A" })).toBeVisible();
});

test("the sign-in page stands outside the app's frame, and its logo leads home", async ({
  page,
}) => {
  await page.goto("/sign-in");

  await expect(page.getByRole("heading", { level: 1, name: "Entrar en Squadio" })).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);
  // The card offers the demo while sign-up is off, so the line below has nothing to add.
  await expect(page.getByText("¿Solo quieres mirar?")).toHaveCount(0);
  await expect(page.locator("[data-slot=standalone-footer]")).toBeHidden();

  await page.getByRole("link", { name: "Squadio" }).click();

  await expect(page).toHaveURL(/\/$/);
});

test("the sign-in page speaks English under /en", async ({ page }) => {
  await page.goto("/en/sign-in");

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1, name: "Sign in to Squadio" })).toBeVisible();
  await expect(page.getByText(/You can't sign in with an account yet/)).toBeVisible();
});

test("Better Auth answers under /api/auth, outside the locales", async ({ request }) => {
  const response = await request.get("/api/auth/ok");

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
});

for (const path of ["/sign-in", "/en/sign-in"]) {
  test(`${path} has no detectable accessibility violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await expectNoAxeViolations(page);
  });
}

// The background film (ADR 0018) is a static file: its name changes with each cut, so it can be
// cached for good.
test("the background film is served as a video cached for good", async ({ request }) => {
  for (const file of ["rol-cubierto-v2.av1.mp4", "rol-cubierto-v2.h264.mp4"]) {
    const response = await request.get(`/film/${file}`);

    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("video/mp4");
    expect(response.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
    // Safari asks for a video in ranges and plays nothing without them.
    const range = await request.get(`/film/${file}`, { headers: { Range: "bytes=0-1" } });
    expect(range.status()).toBe(206);
  }
});
