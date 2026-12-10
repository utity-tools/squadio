import { expect, test } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";

// The public landing at `/` (ADR 0018, direction C), always dark; the app's Inicio is at `/home`.

const TITLE = "Toma la decisión correcta antes de firmar";
const GUIDE = /\/scenarios\/6d656d6f-0000-4000-8000-000000000200$/;

test("the landing says what Squadio is for, in Spanish", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Squadio");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  await expect(page.getByText(/Un simulador de staffing para consultoras/)).toBeVisible();
});

test("text is set in Inter at 510 (ADR 0018)", async ({ page }) => {
  await page.goto("/");

  const style = await page.getByRole("heading", { level: 1 }).evaluate((element) => {
    const { fontFamily, fontWeight } = getComputedStyle(element);
    return { fontFamily, fontWeight };
  });
  expect(style.fontFamily).toMatch(/^"?Inter/);
  expect(style.fontWeight).toBe("510");
});

test("the landing is dark in the light theme too", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("[data-landing]")).toHaveCSS("color-scheme", "dark");
  // Its overscroll and scrollbars too, though the preference stays light.
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
});

test("the header stays on top and leads to the demo from the keyboard", async ({ page }) => {
  // Needs the demo organization: `pnpm db:migrate` and `pnpm db:seed` (CI does both).
  await page.goto("/");
  const header = page.getByRole("banner");

  await page.mouse.wheel(0, 600);
  await expect(header).toBeInViewport();
  const demo = header.getByRole("link", { name: "Probar la demo", exact: true });
  await demo.focus();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(GUIDE);
  await expect(page.getByRole("heading", { level: 1, name: "Plan A" })).toBeVisible();
});

for (const [device, viewport] of [
  ["a desktop", { width: 1280, height: 800 }],
  ["a phone", { width: 390, height: 844 }],
] as const) {
  test(`on ${device}, the editor under the hero shows Plan A's margin`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");

    await expect(
      page.getByRole("region", { name: TITLE }).getByRole("img", {
        name: /^Plan A de Customer portal: margen neto 63\.356\s€, 31,7\s%\.$/,
      }),
    ).toBeVisible();
  });
}

for (const [link, hash, heading] of [
  ["Equipo", "#equipo", "Monta tu squad"],
  ["Plazos", "#plazos", "Cambia el plazo, mira el margen"],
  ["Novedades", "#novedades", "Novedades"],
] as const) {
  test(`the header leads to ${link}, with its title clear of the header`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    await page
      .getByRole("navigation", { name: "Principal" })
      .getByRole("link", { name: link })
      .click();

    await expect(page).toHaveURL(new RegExp(`${hash}$`));
    const title = page.getByRole("heading", { level: 2, name: heading });
    await expect(title).toBeInViewport();
    const header = await page.getByRole("banner").boundingBox();
    const box = await title.boundingBox();
    expect(box?.y ?? 0).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0));
  });
}

test("the news under the title leads to the scenarios", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("link", { name: /^Nuevo\s*Historial de revisiones/ }).click();

  await expect(page).toHaveURL(/#escenarios$/);
  await expect(page.getByRole("heading", { level: 2, name: "Compara y elige" })).toBeInViewport();
});

test("with reduced motion, every panel shows its end at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  await expect(page.getByRole("img", { name: /Elegido: Plan B\.$/ })).toBeAttached();
  const team = page.getByRole("region", { name: "Monta tu squad" });
  await expect(team.getByText(/añadido al 100 %/)).toHaveCSS("opacity", "1");
  const statement = page.getByText(/Un simulador de staffing para consultoras/);
  await expect(statement.locator("[data-word]")).toHaveCount(0);
});

test("the access panel's tabs answer the keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#permisos");
  const tabs = page.getByRole("tablist", { name: "Qué ve cada uno" });

  // Until the page hydrates a key does nothing: try from «Con tarifas» until it answers.
  await expect(async () => {
    await tabs.getByRole("tab", { name: "Con tarifas" }).click();
    await page.keyboard.press("ArrowRight");
    await expect(tabs.getByRole("tab", { name: "Sin tarifas" })).toBeFocused({ timeout: 500 });
  }).toPass();
  await expect(tabs.getByRole("tab", { name: "Sin tarifas" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tabpanel", { name: "Falta una tarifa" })).toContainText("Pendiente");
});

test("on a phone, the menu leads to a section and closes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(page.getByRole("navigation", { name: "Principal" })).toBeHidden();
  await page.getByRole("button", { name: "Abrir el menú" }).click();
  const menu = page.getByRole("dialog", { name: "Menú" });
  await menu.getByRole("link", { name: "Novedades" }).click();

  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(/#novedades$/);
  await expect(page.getByRole("heading", { level: 2, name: "Novedades" })).toBeInViewport();
});

test("on a phone, the menu closes with Escape, back to its button", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const button = page.getByRole("button", { name: "Abrir el menú" });

  await button.click();
  const menu = page.getByRole("dialog", { name: "Menú" });
  await expect(menu.getByRole("link", { name: "Entrar" })).toBeVisible();
  await expectNoAxeViolations(page, '[role="dialog"]');
  await page.keyboard.press("Escape");

  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
});

test("the footer switches to English and back", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("contentinfo").getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { level: 1, name: "Make the right call before you sign" }),
  ).toBeVisible();

  await page.getByRole("contentinfo").getByRole("link", { name: "Español" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
});

test("the closing call leads to the demo, and the footer to the code", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");

  await expect(footer.getByRole("link", { name: "Código en GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/utity-tools/squadio",
  );
  await page
    .getByRole("region", { name: "Creado para estrategas del negocio. Prueba Squadio hoy." })
    .getByRole("link", { name: "Probar la demo" })
    .click();

  await expect(page).toHaveURL(GUIDE);
});

test("«Entrar» leads to the sign-in page, which says sign-up is closed", async ({ page }) => {
  // E2E runs with sign-up off, as production does (ADR 0012).
  await page.goto("/");

  await page.getByRole("banner").getByRole("link", { name: "Entrar" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Entrar en Squadio" })).toBeVisible();
  await expect(page.getByText(/Todavía no se puede entrar con una cuenta/)).toBeVisible();
});

// The landing is dark only (ADR 0018): checked in the dark, on a desktop and a phone, in both
// languages, scrolled to the end so every panel has played.
for (const [device, viewport] of [
  ["a desktop", { width: 1280, height: 800 }],
  ["a phone", { width: 390, height: 844 }],
] as const) {
  for (const path of ["/", "/en"]) {
    test(`${path} has no accessibility violations on ${device}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(path);
      for (let y = 0; y < 20; y++) await page.mouse.wheel(0, 800);

      await expectNoAxeViolations(page);
    });
  }
}

test("an unknown path answers 404 with a localized page", async ({ page }) => {
  const response = await page.goto("/en/no-such-page");

  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle("We couldn't find this page · Squadio");
  await expect(
    page.getByRole("heading", { level: 1, name: "We couldn't find this page" }),
  ).toBeVisible();
});

for (const path of ["/no-such-file.txt", "/api/no-such-route"]) {
  test(`${path}, which the proxy skips, answers 404 with the Spanish page`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(
      page.getByRole("heading", { level: 1, name: "No encontramos esta página" }),
    ).toBeVisible();
    await expectNoAxeViolations(page);
  });
}

test("/no-such-page has no detectable accessibility violations", async ({ page }) => {
  await page.goto("/no-such-page");

  await expectNoAxeViolations(page);
});
