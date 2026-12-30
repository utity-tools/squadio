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
    const { fontFamily, fontWeight, fontSize, letterSpacing } = getComputedStyle(element);
    const tracking = Number.parseFloat(letterSpacing) / Number.parseFloat(fontSize);
    return { fontFamily, fontWeight, tracking };
  });
  expect(style.fontFamily).toMatch(/^"?Inter/);
  expect(style.fontWeight).toBe("510");
  // Its size's own, not the -0.02em every heading starts from.
  expect(style.tracking).toBeCloseTo(-0.022, 4);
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
  test(`on ${device}, the film behind the hero is named with Plan A's margin`, async ({ page }) => {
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

for (const [device, viewport, film] of [
  ["a desktop", { width: 1280, height: 800 }, "live-figures-v1"],
  ["a phone", { width: 390, height: 844 }, "live-figures-v1-720p"],
] as const) {
  test(`on ${device}, the hero plays «Cifras vivas» in the page's language`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/en");
    const hero = page.getByRole("region", { name: "Make the right call before you sign" });

    // The source the browser chose, not just those on offer.
    await expect
      .poll(() => hero.locator("video").evaluate((video: HTMLVideoElement) => video.currentSrc))
      .toMatch(new RegExp(`/film/${film}\\.en\\.(av1|h264)\\.mp4$`));
  });
}

test("with reduced motion, the hero holds the film's last frame and nothing moves", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const hero = page.getByRole("region", { name: TITLE });

  await expect(hero.locator("picture img")).toHaveJSProperty("complete", true);
  expect(
    await hero.locator("picture img").evaluate((img: HTMLImageElement) => img.currentSrc),
  ).toMatch(/\/film\/live-figures-v1\.es-last\.jpg$/);
  await expect(hero.locator("video")).toHaveCount(0);
  const statement = page.getByText(/Un simulador de staffing para consultoras/);
  await expect(statement.locator("[data-word]")).toHaveCount(0);
});

for (const [device, viewport] of [
  ["a desktop", { width: 1280, height: 800 }],
  ["a phone", { width: 390, height: 844 }],
] as const) {
  test(`on ${device}, each feature shows its plate, optimized, in the page's language`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/en#escenarios");

    const plate = page
      .getByRole("region", { name: "Compare and choose" })
      .getByRole("img", { name: /Plan B: net margin €76,078, 38%\. .* Chosen: Plan B\.$/ });
    await expect(plate).toBeVisible();
    await expect(plate).toHaveJSProperty("complete", true);
    const source = await plate.evaluate((img: HTMLImageElement) => ({
      src: decodeURIComponent(img.currentSrc),
      width: img.naturalWidth,
    }));
    expect(source.src).toContain("/_next/image?url=/landing/compare-v1.en.png");
    // Sized to the screen, never the 3200-pixel original.
    expect(source.width).toBeLessThan(3200);
  });
}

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
  // While it streams in, the outline holds the same words, unseen.
  await expect(
    page.getByText(/Todavía no se puede entrar con una cuenta/).filter({ visible: true }),
  ).toBeVisible();
});

// The landing is dark only (ADR 0018): checked in the dark, on a desktop and a phone, in both
// languages, scrolled to the end so every plate has loaded.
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

test(
  "a phone gets the film's lighter cut, and no other",
  { tag: "@phone-only" },
  async ({ page }) => {
    const videos: string[] = [];
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.endsWith(".mp4")) videos.push(pathname);
    });

    await page.goto("/");

    await expect
      .poll(() => page.locator("video").evaluate((film: HTMLVideoElement) => film.currentTime))
      .toBeGreaterThan(0);
    expect(new Set(videos).size).toBe(1);
    expect(videos[0]).toMatch(/^\/film\/live-figures-v1-720p\.es\.(av1|h264)\.mp4$/);
  },
);
