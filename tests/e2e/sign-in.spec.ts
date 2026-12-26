import { expect, test } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";

// E2E runs with sign-up off, as production does until the owner's processing review (ADR 0012).
// The open state, which needs GitHub or Google, is covered by unit and database tests.

test("with sign-up off, the sign-in page offers the demo and no provider", async ({ page }) => {
  await page.goto("/sign-in");

  await expect(page).toHaveTitle("Entrar · Squadio");
  await expect(page.getByRole("heading", { level: 1, name: "Entrar en Squadio" })).toBeVisible();
  // While it streams in, the outline holds the same words, unseen.
  await expect(
    page.getByText(/Todavía no se puede entrar con una cuenta/).filter({ visible: true }),
  ).toBeVisible();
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
  await expect(page.locator("[data-slot=sign-in-note]")).toBeHidden();

  await page.getByRole("link", { name: "Squadio" }).click();

  await expect(page).toHaveURL(/\/$/);
});

test("the sign-in page speaks English under /en", async ({ page }) => {
  await page.goto("/en/sign-in");

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1, name: "Sign in to Squadio" })).toBeVisible();
  // While it streams in, the outline holds the same words, unseen.
  await expect(
    page.getByText(/You can't sign in with an account yet/).filter({ visible: true }),
  ).toBeVisible();
});

// The card is outlined while the request is read, at the size it will have, so nothing moves when
// what it offers arrives (audit of 2026-12-11, P-03). Without JavaScript the outline stays.
for (const path of ["/sign-in", "/en/sign-in"]) {
  test(`${path} outlines its card at its final size`, async ({ page, browser, baseURL }) => {
    const still = await browser.newContext({ javaScriptEnabled: false, baseURL });
    try {
      const outline = await still.newPage();
      await outline.goto(path);
      await page.goto(path);
      await expect(page.getByRole("main").getByRole("link", { name: /demo/i })).toBeVisible();
      await expect(outline.locator("[data-slot=sign-in-card] [data-slot=skeleton]")).toBeVisible();

      for (const width of [320, 375, 768, 1280]) {
        const [before, after] = await Promise.all(
          [outline, page].map(async (each) => {
            await each.setViewportSize({ width, height: 800 });
            return each.locator("[data-slot=sign-in-card]").boundingBox();
          }),
        );
        expect(before, `at ${width}`).toEqual(after);
      }
    } finally {
      await still.close();
    }
  });
}

test("Better Auth answers under /api/auth, outside the locales", async ({ request }) => {
  const response = await request.get("/api/auth/ok");

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
});

for (const path of ["/sign-in", "/en/sign-in"]) {
  for (const [screen, size] of [
    ["desktop", { width: 1280, height: 720 }],
    ["phone", { width: 390, height: 844 }],
  ] as const) {
    test(`${path} has no detectable accessibility violations on a ${screen}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto(path);
      await expect(page.getByRole("main").getByRole("link", { name: /demo/i })).toBeVisible();

      await expectNoAxeViolations(page);
    });
  }
}

// The page is always dark, over the background film (ADR 0018, amended 2026-12-10): the brand's
// words on the left, the card on the right, the film behind both, as decoration.
for (const { path, title, lead } of [
  {
    path: "/sign-in",
    title: "Toma la decisión correcta antes de firmar",
    lead: /Un simulador de staffing para consultoras/,
  },
  {
    path: "/en/sign-in",
    title: "Make the right call before you sign",
    lead: /A staffing simulator for consultancies/,
  },
]) {
  test(`${path} sets the brand's words beside the card, over the film`, async ({ page }) => {
    await page.goto(path);

    await expect(page.locator("[data-theme=dark]").first()).toBeVisible();
    // Behind the frame, the page and its overscroll are dark too, scrollbars included.
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
    const main = page.getByRole("main");
    await expect(main.getByText(title)).toBeVisible();
    await expect(main.getByText(lead)).toBeVisible();
    await expect(page.getByRole("contentinfo").getByText("© 2026 Squadio")).toBeVisible();
    // The film plays once, muted and inline, and stays out of the accessibility tree.
    const film = page.locator("video");
    await expect(film).toHaveJSProperty("muted", true);
    await expect(film).toHaveJSProperty("loop", false);
    await expect(film).toHaveJSProperty("controls", false);
    await expect(film.locator("xpath=ancestor::*[@aria-hidden='true']")).toHaveCount(1);
    // The card sits on the right, clear of the brand's words, and both are centred on the page.
    const card = (await page.locator("[data-slot=sign-in-card]").boundingBox())!;
    const words = (await page.locator("[data-slot=sign-in-words]").boundingBox())!;
    expect(card.x).toBeGreaterThan(words.x + words.width);
    const middle = page.viewportSize()!.height / 2;
    expect(Math.abs(card.y + card.height / 2 - middle)).toBeLessThan(16);
    expect(Math.abs(words.y + words.height / 2 - middle)).toBeLessThan(16);
  });
}

test("on a phone the sign-in page fetches neither the film nor its poster", async ({ page }) => {
  const films: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/film/")) films.push(request.url());
  });
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { level: 1, name: "Entrar en Squadio" })).toBeVisible();
  await page.waitForLoadState("networkidle");

  await expect(page.locator("video")).toHaveCount(0);
  expect(films).toEqual([]);
});

test("with reduced motion the sign-in page shows the film's last frame, still", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });

  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { level: 1, name: "Entrar en Squadio" })).toBeVisible();

  await expect(page.locator("video")).toHaveCount(0);
  await expect
    .poll(() => page.locator("picture img").evaluate((image: HTMLImageElement) => image.currentSrc))
    .toMatch(/\/film\/rol-cubierto-v2-last\.jpg$/);
});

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
