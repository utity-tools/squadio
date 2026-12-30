import { type Page, expect, test } from "@playwright/test";

import { SITE_PAGES, SITE_ROOT, pagePath } from "../../src/lib/design-system/site-index";
import { expectNoAxeViolations } from "./support/axe";
import { expectHydrated } from "./support/hydration";

// The design system's site is static: it needs no data.

const paths = [SITE_ROOT, ...SITE_PAGES.map(({ slug }) => pagePath(slug))];
const locales = [
  { locale: "es", prefix: "" },
  { locale: "en", prefix: "/en" },
] as const;

const expectNoSideways = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

for (const { locale, prefix } of locales) {
  for (const path of paths) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`${prefix}${path} is accessible in the ${colorScheme} theme`, async ({ page }) => {
        const errors: string[] = [];
        page.on("console", (message) => {
          if (message.type() === "error") errors.push(message.text());
        });
        await page.emulateMedia({ colorScheme });
        await page.goto(prefix + path);

        await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await expectHydrated(page.getByRole("searchbox").first());
        await expectNoAxeViolations(page);
        await expectNoSideways(page);
        expect(errors).toEqual([]);
      });
    }

    test(`${prefix}${path} fits a phone, with 44 px under a finger`, async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: 375, height: 812 },
        hasTouch: true,
        isMobile: true,
      });
      const page = await context.newPage();
      await page.goto(prefix + path);
      await expectHydrated(page.getByRole("radio").first());
      await page.locator("summary").first().click();

      await expectNoSideways(page);
      const small = await page
        .locator(
          '[data-slot="button"]:not([data-variant="link"]), [data-slot="segmented-item"], select, summary, header a, details a, input:not([type="checkbox"], [type="radio"])',
        )
        .evaluateAll((elements) =>
          elements
            .filter((element) => element.checkVisibility())
            .map((element) => ({
              name: element.getAttribute("aria-label") ?? element.textContent,
              height: element.getBoundingClientRect().height,
            }))
            .filter(({ height }) => height < 43.5),
        );
      expect(small).toEqual([]);
      await expectNoAxeViolations(page);
      await context.close();
    });
  }

  test(`every link of the index in ${locale} leads to its section`, async ({ page }) => {
    for (const { slug, sections } of SITE_PAGES) {
      await page.goto(prefix + pagePath(slug));
      const links = page.getByRole("complementary").locator("a[href*='#']");
      await expect(links).toHaveCount(sections.length);
      const hrefs = await links.evaluateAll((all) => all.map((each) => each.getAttribute("href")));
      expect(hrefs).toEqual(sections.map(({ id }) => `${prefix}${pagePath(slug)}#${id}`));
      for (const { id } of sections) await expect(page.locator(`section#${id}`)).toHaveCount(1);
    }
  });
}

test("stays out of search engines, and its words out of the app's pages", async ({ page }) => {
  for (const path of paths) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  }
  const app = await page.request.get("/sign-in");
  expect(await app.text()).not.toContain("DesignSystem");
});

test("the keyboard skips the index, and a search leads to a section", async ({ page }) => {
  await page.goto(SITE_ROOT);
  const search = page.getByRole("searchbox", { name: "Buscar en la documentación" });
  await expectHydrated(search);
  await page.getByRole("link", { name: "Saltar al contenido" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();

  await search.fill("linea temporal");
  await page
    .getByRole("complementary")
    .getByRole("link", { name: "Línea temporal" })
    .press("Enter");
  await expect(page).toHaveURL(/\/design-system\/patterns#timeline$/);
  await expect(page.getByRole("heading", { name: "Línea temporal" })).toBeInViewport();
});

for (const { prefix, name, title } of [
  { prefix: "", name: "Sistema de diseño", title: "Sistema de diseño de Squadio" },
  { prefix: "/en", name: "Design system", title: "Squadio design system" },
]) {
  test(`the footer of ${prefix}/ leads to it`, async ({ page }) => {
    await page.goto(`${prefix}/`);
    await page.getByRole("contentinfo").getByRole("link", { name, exact: true }).click();

    await expect(page).toHaveURL(new RegExp(`${prefix}/design-system$`));
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  });
}

test("keeps the page when the language changes", async ({ page }) => {
  await page.goto(pagePath("patterns"));
  await page.getByRole("link", { name: /English/ }).click();

  await expect(page).toHaveURL(/\/en\/design-system\/patterns$/);
  await expect(page.getByRole("heading", { level: 1, name: "Patterns" })).toBeVisible();
});

for (const slug of ["decisions", "actions"] as const) {
  test(`every dialog of ${slug} is accessible`, async ({ page }) => {
    test.slow();
    await page.goto(pagePath(slug));
    const triggers = page.locator('main button[aria-haspopup="dialog"]');
    await expectHydrated(triggers.first());
    const count = await triggers.count();
    expect(count).toBeGreaterThan(5);
    const dialog = page.locator('[role="dialog"], [role="alertdialog"]');
    for (let at = 0; at < count; at++) {
      await triggers.nth(at).press("Enter");
      await expect(dialog).toBeVisible();
      await expectNoAxeViolations(page);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    }
  });
}

for (const [name, slug] of [
  ["Abrir panel", "patterns"],
  ["Abrir diálogo", "patterns"],
  ["Abrir confirmación", "patterns"],
  ["Abrir el menú", "navigation"],
] as const) {
  test(`${name} is accessible and gives the focus back`, async ({ page }) => {
    await page.goto(pagePath(slug));
    const button = page.getByRole("button", { name });
    await expectHydrated(button);
    await button.press("Enter");
    await expect(page.locator('[role="dialog"], [role="alertdialog"]')).toBeVisible();
    await expectNoAxeViolations(page);

    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
  });
}
