import { type Page, expect, test } from "@playwright/test";

import { pagePath } from "../../src/lib/design-system/site-index";
import { expectHydrated } from "../e2e/support/hydration";
import { openTeam } from "../e2e/support/scenario-card";

// Compared screenshots of the key screens (ADR 0019, amendment of 2026-12-11): at a desk and on a
// phone (the config's projects), light and dark. A page that scrolls is pictured whole; the app's
// shell scrolls inside its own regions, so there the picture is the window. They prove what the class assertions in jsdom
// could not: that the layout, by its container's width, looks as approved. Only screens that do not
// follow today's date: the demo's Customer portal has fixed dates. Needs the demo organization.
//
// A change that moves pixels on purpose takes new pictures with `pnpm test:visual:update`; the
// pull request then shows them beside the old ones.

const demoId = (n: number) => `6d656d6f-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PORTAL = demoId(100);
const PLAN_A = demoId(200);
const PLAN_B = demoId(201);

/**
 * Project Manager 1 is also on the demo's ongoing Run plan, whose dates follow the day the seed ran:
 * how many weeks they pass 100 % changes with it.
 */
const overAllocation = (page: Page) => [
  page.getByText(/pasa del 100\s%/),
  // The whole line: the flag's own width follows the count.
  page.locator("[data-over-allocated]").locator(".."),
];

/** Whether this is the phone, where the team is a tab of the scenario's card. */
const onPhone = (page: Page) => page.viewportSize()!.width < 768;

/**
 * The team's view is chosen once the page hydrates, and the tree's nodes show once they are measured
 * and placed: a picture taken earlier shows an empty canvas.
 */
const teamShown = async (page: Page) => {
  if (onPhone(page)) await openTeam(page);
  const view = page.locator("[data-team-view]");
  await expect(
    page.getByRole("radiogroup", { name: "Vista" }).getByRole("radio", { checked: true }),
  ).toBeVisible();
  await expect(view).toBeVisible();
  if ((await view.locator(".react-flow").count()) > 0) {
    await expect(view.locator(".react-flow__node").first()).toBeVisible();
  }
};

const BOTH = ["light", "dark"] as const;
// Set over the film, always dark whatever the preference (ADR 0018): one picture is enough.
const FILM = ["dark"] as const;

const SCREENS = [
  { name: "landing", path: "/", themes: FILM },
  { name: "sign-in", path: "/sign-in", themes: FILM },
  { name: "design-system", path: pagePath("components"), themes: BOTH },
  // The import itself needs an account: its pieces are pictured on the design system's page.
  { name: "design-system-import", path: pagePath("import"), themes: BOTH },
  { name: "project", path: `/projects/${PORTAL}`, themes: BOTH },
  {
    name: "scenario",
    path: `/scenarios/${PLAN_A}`,
    themes: BOTH,
    mask: overAllocation,
    // As it opens: a phone shows the card, whose team is in a tab.
    ready: async (page: Page) => {
      if (onPhone(page)) await expectHydrated(page.getByRole("tab", { name: "Equipo" }));
      else await teamShown(page);
    },
  },
  // The team as a table at a desk too, where the scenario opens on the tree.
  {
    name: "scenario-table",
    path: `/scenarios/${PLAN_A}?view=table`,
    themes: BOTH,
    mask: overAllocation,
    ready: teamShown,
  },
  {
    name: "comparison",
    path: `/projects/${PORTAL}/compare?s=${PLAN_A}&s=${PLAN_B}`,
    themes: BOTH,
  },
] as const;

for (const screen of SCREENS) {
  const { name, path, themes } = screen;
  for (const colorScheme of themes) {
    test(`${name} in the ${colorScheme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
      // Everything the page asks for has arrived, and its fonts are in.
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);
      if ("ready" in screen) await screen.ready(page);

      await expect(page).toHaveScreenshot(`${name}-${colorScheme}.png`, {
        fullPage: true,
        mask: "mask" in screen ? screen.mask(page) : [],
      });
    });
  }
}
