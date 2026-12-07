import { expect, test } from "@playwright/test";

import { expectHydrated } from "./support/hydration";

// Under a finger every button, field and segment is at least 44 px (ADR 0017), and the room they
// take does not push the page sideways. Needs the demo organization.

const demoId = (n: number) => `6d656d6f-0000-4000-8000-${String(n).padStart(12, "0")}`;
const controls = [
  '[data-slot="button"]:not([data-variant="link"])',
  '[data-slot="segmented-item"]',
  "select",
  'input:not([type="checkbox"], [type="radio"], [type="hidden"], [type="file"])',
].join(", ");

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

for (const path of [
  "/home",
  "/projects",
  `/projects/${demoId(100)}`,
  "/people",
  `/scenarios/${demoId(200)}`,
]) {
  test(`gives every control of ${path} 44 px`, async ({ page }) => {
    await page.goto(path);
    await expectHydrated(page.getByRole("button").first());

    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    // The canvas draws at its own zoom: its nodes are not laid out in the page's pixels.
    const small = await page.locator(controls).evaluateAll((elements) =>
      elements
        .filter((element) => element.checkVisibility() && !element.closest(".react-flow"))
        .map((element) => ({
          name: element.getAttribute("aria-label") ?? element.textContent,
          height: element.getBoundingClientRect().height,
        }))
        .filter(({ height }) => height < 43.5),
    );

    expect(small).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
  });
}

test("gives a menu's items 44 px", async ({ page }) => {
  await page.goto("/people");
  const order = page.getByRole("button", { name: /^Orden/ });
  await expectHydrated(order);
  await order.click();
  await expect(page.getByRole("menu")).toBeVisible();

  const items = await page.getByRole("menuitemradio").all();
  expect(items.length).toBeGreaterThan(1);
  for (const item of items) {
    expect((await item.boundingBox())?.height).toBeGreaterThanOrEqual(43.5);
  }
});

test("gives each tick to compare 44 px, and its edge marks it", async ({ page }) => {
  await page.goto(`/projects/${demoId(100)}`);
  const scenarios = page.getByRole("region", { name: "Escenarios" });
  const ticks = scenarios.getByRole("checkbox");
  await expectHydrated(ticks.first());
  const count = await ticks.count();
  expect(count).toBeGreaterThan(1);
  for (let at = 0; at < count; at++) {
    const label = scenarios.locator("label").nth(at);
    const box = (await label.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(43.5);
    expect(box.width).toBeGreaterThanOrEqual(43.5);
    await label.tap({ position: { x: 3, y: box.height / 2 } });
    await expect(ticks.nth(at)).toBeChecked();
  }
});

test("gives the sidebar's rows 44 px on a tablet held sideways", async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto("/home");
  const banner = page.getByRole("banner");
  await expectHydrated(banner.getByRole("button", { name: "Plegar la barra lateral" }));
  // The theme's buttons come with the account, which streams in after the rest of the sidebar.
  await expect(banner.getByRole("radiogroup", { name: "Tema" })).toBeVisible();

  const rows = await banner
    .locator("nav a, button")
    .evaluateAll((elements) =>
      elements
        .filter((element) => element.checkVisibility())
        .map((element) => element.getBoundingClientRect().height),
    );
  expect(rows.length).toBeGreaterThan(6);
  expect(Math.min(...rows)).toBeGreaterThanOrEqual(43.5);
});
