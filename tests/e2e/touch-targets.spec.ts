import { type Page, expect, test } from "@playwright/test";

import { expectHydrated } from "./support/hydration";
import { openTeam } from "./support/scenario-card";
import { test as signedIn } from "./support/signed-in";
import { openBreakdown } from "./support/summary";

// Under a finger whatever can be pressed takes 44 px (ADR 0017), by its box or by a hit area around
// it, and the room that takes does not push the page sideways. Needs the demo organization.

const demoId = (n: number) => `6d656d6f-0000-4000-8000-${String(n).padStart(12, "0")}`;

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
signedIn.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

/**
 * The controls a finger would miss. Each is pressed 21 px above, below, left and right of its
 * centre: what answers must be the control itself, so a hit area that a neighbour covers or a box
 * cuts off counts as small. Out of it: links in a sentence, which WCAG 2.5.8 leaves out too, and
 * React Flow's own link and canvas, drawn at their own zoom.
 */
const smallTargets = (page: Page, inside = "body") =>
  page.locator(inside).evaluate((root) => {
    const controls = root.querySelectorAll<HTMLElement>(
      "a[href], button, input:not([type=hidden], [type=file]), select, textarea, summary",
    );
    const small: string[] = [];
    for (const control of controls) {
      const target = control.closest("label") ?? control;
      const inText = control.tagName === "A" && control.closest("p, [data-in-text]") !== null;
      if (inText || control.closest(".react-flow") || control.closest(".sr-only")) continue;
      if (!control.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      target.scrollIntoView({ block: "center", behavior: "instant" });
      const box = target.getBoundingClientRect();
      // Clipped to a pixel until the focus shows it, as the skip link.
      if (box.width < 2) continue;
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const missed = [
        [x, y - 21],
        [x, y + 21],
        [x - 21, y],
        [x + 21, y],
      ].some(([left, top]) => !target.contains(document.elementFromPoint(left!, top!)));
      if (missed) {
        const name = control.getAttribute("aria-label") ?? control.textContent;
        small.push(`${name.trim()} ${Math.round(box.width)}x${Math.round(box.height)}`);
      }
    }
    return small;
  });

/** The page's own content is there, no longer its outline, which has nothing to press. */
const contentShown = (page: Page) => expect(page.locator("[data-slot=skeleton]")).toHaveCount(0);

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const path of [
  "/sign-in",
  "/home",
  "/projects",
  `/projects/${demoId(100)}`,
  `/projects/${demoId(100)}/compare?s=${demoId(200)}&s=${demoId(201)}`,
  "/people",
  `/scenarios/${demoId(200)}?view=table`,
  `/scenarios/${demoId(200)}?view=tree`,
]) {
  test(`gives every control of ${path} 44 px`, async ({ page }) => {
    await page.goto(path);
    await contentShown(page);
    await expectHydrated(page.getByRole("link").first());
    if (path.includes("?view=")) await openTeam(page);

    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    expect(await smallTargets(page)).toEqual([]);
    if (!path.includes("/compare")) expect(await sideways(page)).toBeLessThanOrEqual(0);
  });
}

signedIn("gives every control an owner has 44 px", async ({ page, signInAs }) => {
  await signInAs("owner");
  for (const path of [
    "/home",
    "/projects",
    "/people",
    "/import",
    "/organization",
    "/organization/members",
  ]) {
    await page.goto(path);
    await contentShown(page);
    await expectHydrated(page.getByRole("button").first());
    expect(await smallTargets(page), path).toEqual([]);
    expect(await sideways(page), path).toBeLessThanOrEqual(0);
  }

  await page.goto("/people");
  const add = page.getByRole("button", { name: "Añadir persona" });
  await expectHydrated(add);
  await add.click();
  // Still, once it has slid in.
  await page
    .getByRole("dialog")
    .evaluate((sheet) => Promise.all(sheet.getAnimations().map((each) => each.finished)));
  expect(await smallTargets(page, "[role=dialog]")).toEqual([]);
});

test("gives a statement's every definition 44 px of its own", async ({ page }) => {
  await page.goto(`/scenarios/${demoId(200)}`);
  await openBreakdown(page);
  expect(await smallTargets(page)).toEqual([]);
});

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
