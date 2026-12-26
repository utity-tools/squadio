import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

import { expectNoAxeViolations } from "./support/axe";
import { deny } from "./support/deny";
import { expectHydrated } from "./support/hydration";
import { scenarioCard } from "./support/scenario-card";
import { expect, test } from "./support/signed-in";

// The app's one frame (ADR 0017): from lg no top bar, and a sidebar that is the page's banner,
// with the logo on top and the organization and the account at its foot (signed out, the theme in
// the account's place); open on the app's pages and folded to a 56 px icon rail in the scenario editor. Each place remembers the
// person's choice. Below lg (boards 28–30) a 56 px top bar and its ☰ menu replace the sidebar.
// Needs the demo organization for the scenario page.
const GUIDE_SCENARIO = "6d656d6f-0000-4000-8000-000000000200";

const PORTAL = "6d656d6f-0000-4000-8000-000000000100";

const sidebarOf = (page: Page) => page.getByRole("navigation", { name: "Secciones" });
const widthOf = async (page: Page) =>
  (await sidebarOf(page).locator("..").boundingBox())?.width ?? 0;

test("from lg the sidebar is the only banner: the logo on top, the theme at its foot", async ({
  page,
}) => {
  await page.goto("/home");

  const banner = page.getByRole("banner");
  await expect(banner).toHaveCount(1);
  await expect(banner.getByRole("navigation", { name: "Secciones" })).toBeVisible();
  await expect(banner.getByRole("link", { name: "Squadio, Inicio" })).toHaveAttribute(
    "href",
    "/home",
  );
  await expect(banner.getByRole("radiogroup", { name: "Tema" })).toBeVisible();
  // It stays in view at the window's height.
  expect((await banner.boundingBox())?.height).toBe(page.viewportSize()?.height);
  // Once there is something to scroll: Inicio's content streams in after the sidebar.
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  await expect.poll(overflow).toBeGreaterThan(100);
  await page.mouse.wheel(0, 2000);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  // Within a pixel: at the very end the browser scrolls to a whole one, past a fractional height.
  await expect.poll(async () => Math.abs((await banner.boundingBox())?.y ?? NaN)).toBeLessThan(1);
});

test("a visitor's sidebar names the demo, with its chip and its fictitious figures", async ({
  page,
}) => {
  await page.goto("/home");

  const banner = page.getByRole("banner");
  await expect(banner.getByText("Consultora Demo").first()).toBeVisible();
  await expect(banner.getByText("Demo", { exact: true })).toBeVisible();
  await expect(banner.getByText("Nombres y cifras ficticios")).toBeVisible();
});

test("the sidebar is open on Inicio, marks it, and folds to a rail it remembers", async ({
  page,
}) => {
  await page.goto("/home");
  const home = sidebarOf(page).getByRole("link", { name: "Inicio" });
  await expect(home).toHaveAttribute("aria-current", "page");
  await expect(home).toHaveCSS("font-weight", "600");
  await expect(home.getByText("Inicio")).toBeVisible();
  expect(await widthOf(page)).toBe(232);

  const fold = page.getByRole("button", { name: "Plegar la barra lateral" });
  await expectHydrated(fold);
  const icons = () =>
    sidebarOf(page)
      .locator("svg")
      .evaluateAll((all) => all.map((icon) => icon.getBoundingClientRect().toJSON()));
  const open = await icons();
  await fold.click();

  const unfold = page.getByRole("button", { name: "Desplegar la barra lateral" });
  await expect(unfold).toHaveAttribute("aria-expanded", "false");
  await expect.poll(() => widthOf(page)).toBe(56);
  // Folding moves no icon: the same column and the same height.
  expect(await icons()).toEqual(open);
  // The demo stays, as its initials, which say what they are.
  const demo = page.getByRole("banner").getByRole("button", { name: "Consultora Demo" });
  await expect(demo).toBeVisible();
  await demo.hover();
  await expect(page.getByRole("tooltip")).toHaveText(
    "Consultora Demo · Nombres y cifras ficticios",
  );

  // Remembered, and right from the first paint.
  await page.reload();
  expect(await widthOf(page)).toBe(56);
  await expect(page.getByRole("button", { name: "Desplegar la barra lateral" })).toBeVisible();
});

test("the scenario editor starts with the rail, a tooltip on each icon and its card", async ({
  page,
}) => {
  await page.goto(`/scenarios/${GUIDE_SCENARIO}`);
  await expect(page.getByRole("heading", { level: 1, name: "Plan A" })).toBeVisible();

  expect(await widthOf(page)).toBe(56);
  const home = sidebarOf(page).getByRole("link", { name: "Inicio" });
  await expectHydrated(page.getByRole("button", { name: "Desplegar la barra lateral" }));
  await home.hover();
  await expect(page.getByRole("tooltip")).toHaveText("Inicio");

  // The scenario's bar leads to its project and its card names the organization (ADR 0019), and
  // the theme stacks in the rail.
  const trail = page.getByRole("navigation", { name: "Ruta de navegación" });
  await expect(trail.getByRole("link", { name: "Customer portal" })).toBeVisible();
  await expect(scenarioCard(page)).toContainText("Consultora Demo");
  const theme = page.getByRole("banner").getByRole("radiogroup", { name: "Tema" });
  await expect(theme).toBeVisible();
  // Stacked, it fits the 56 px rail.
  const [switchBox, rail] = await Promise.all([
    theme.boundingBox(),
    page.getByRole("banner").boundingBox(),
  ]);
  expect(switchBox!.height).toBeGreaterThan(switchBox!.width);
  expect(switchBox!.x + switchBox!.width).toBeLessThanOrEqual(rail!.x + rail!.width);
  // A scenario lives under its project, so the editor sits in Proyectos, which is not its page.
  await expect(sidebarOf(page).getByRole("link", { name: "Proyectos" })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

for (const viewport of [
  { name: "a phone", width: 390, height: 844 },
  { name: "an iPad held upright", width: 820, height: 1180 },
]) {
  test(`on ${viewport.name} a section's page names itself once, under a 56 px bar without its organization`, async ({
    page,
    signInAs,
  }) => {
    await signInAs("owner");
    await page.setViewportSize(viewport);
    for (const [path, title] of [
      ["/home", "Inicio"],
      ["/projects", "Proyectos"],
      ["/organization/members", "Miembros"],
    ] as const) {
      await page.goto(path);
      const bar = page.getByRole("banner");
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await expect(bar.getByRole("navigation", { name: "Ruta de navegación" })).toHaveCount(0);
      expect((await bar.boundingBox())?.height).toBe(56);
      // The organization's button is the sidebar's, hidden here, and the menu's.
      await expect(bar.getByRole("button", { name: /^Organización: / })).toHaveCount(0);
    }
  });
}

test("the frame stays put from one section to another, and marks where it is", async ({ page }) => {
  await page.goto("/home");
  const sections = sidebarOf(page);
  await expectHydrated(page.getByRole("button", { name: "Plegar la barra lateral" }));
  // The same element, not another one like it: the pages share the layout's frame.
  await sections.evaluate((element) => element.setAttribute("data-kept", ""));

  await sections.getByRole("link", { name: "Proyectos" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Proyectos" })).toBeVisible();
  await expect(sections).toHaveAttribute("data-kept", "");
  await expect(sections.getByRole("link", { name: "Proyectos" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(sections.getByRole("link", { name: "Inicio" })).not.toHaveAttribute("aria-current");

  await page
    .getByRole("list", { name: "Proyectos" })
    .getByRole("link", { name: "Customer portal" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Customer portal" })).toBeVisible();
  await expect(sections).toHaveAttribute("data-kept", "");
  await expect(sections.getByRole("link", { name: "Proyectos" })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

test("a name too long for the trail is cut", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto(`/projects/${PORTAL}`);
  // The project page's own bar (ADR 0019).
  const trail = page.getByRole("main").getByRole("navigation", { name: "Ruta de navegación" });
  const current = trail.locator("[aria-current=page]");
  await expect(current).toHaveText("Customer portal");
  const oneLine = (await trail.boundingBox())!.height;
  const long = "Migración de la plataforma de reservas ".repeat(8);
  const rename = (element: Element, name: string) => {
    element.textContent = name;
  };
  await current.evaluate(rename, long);
  expect((await trail.boundingBox())!.height).toBe(oneLine);
  expect(await current.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1024);
});

test(
  "on a phone the editor has one bar: the way back to the project, its name and its actions",
  { tag: "@phone-only" },
  async ({ page }) => {
    await page.goto(`/scenarios/${GUIDE_SCENARIO}`);
    const bar = page.getByRole("region", { name: "Datos del escenario" });
    const name = bar.getByRole("heading", { level: 1, name: "Plan A" });
    await expect(name).toBeVisible();

    // No app bar over it: the project's page has the ☰ menu.
    await expect(page.getByRole("banner")).toBeHidden();
    await expect(page.getByRole("button", { name: "Abrir el menú" })).toHaveCount(0);
    const trail = bar.getByRole("navigation", { name: "Ruta de navegación" });
    await expect(trail.getByRole("listitem").filter({ visible: true })).toHaveCount(1);
    const back = trail.getByRole("link", { name: "Customer portal" });
    const actions = bar.getByRole("button", { name: "Acciones de Plan A" });
    const boxes = await Promise.all(
      [back, name, actions].map(async (each) => (await each.boundingBox())!),
    );
    // One row: back, name, actions.
    const [first, second, third] = boxes.map(({ x, width }) => [x, x + width] as const);
    expect(first![1]).toBeLessThanOrEqual(second![0]);
    expect(second![1]).toBeLessThanOrEqual(third![0]);
    expect((await bar.boundingBox())!.height).toBeLessThanOrEqual(72);

    const href = await back.getAttribute("href");
    await back.tap();
    await expect(page).toHaveURL(href!);
    await expect(page.getByRole("button", { name: "Abrir el menú" })).toBeVisible();
  },
);

test("the editor's choice is its own: unfolding there leaves Inicio as it was", async ({
  page,
}) => {
  await page.goto(`/scenarios/${GUIDE_SCENARIO}`);
  const unfold = page.getByRole("button", { name: "Desplegar la barra lateral" });
  await expectHydrated(unfold);
  await unfold.click();
  await expect.poll(() => widthOf(page)).toBe(232);

  await page.goto("/home");
  expect(await widthOf(page)).toBe(232);
  await page.goto(`/scenarios/${GUIDE_SCENARIO}`);
  await expect(page.getByRole("heading", { level: 1, name: "Plan A" })).toBeVisible();
  expect(await widthOf(page)).toBe(232);
});

for (const viewport of [
  { name: "a phone", width: 390, height: 844 },
  { name: "an iPad held upright", width: 820, height: 1180 },
]) {
  test(`on ${viewport.name} the ☰ menu replaces the sidebar, the theme and the account`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/home");

    await expect(sidebarOf(page)).toBeHidden();
    const bar = page.getByRole("banner");
    await expect(bar.getByRole("radiogroup", { name: "Tema" })).toBeHidden();
    expect((await bar.boundingBox())?.height).toBe(56);

    const open = bar.getByRole("button", { name: "Abrir el menú" });
    await expectHydrated(open);
    expect(await open.boundingBox()).toMatchObject({ width: 44, height: 44 });
    await open.click();

    const panel = page.getByRole("dialog", { name: "Menú" });
    const home = panel.getByRole("navigation", { name: "Secciones" }).getByRole("link", {
      name: "Inicio",
    });
    await expect(home).toHaveAttribute("aria-current", "page");
    expect((await home.boundingBox())?.height).toBe(44);
    await expect(panel.getByRole("radiogroup", { name: "Tema" })).toBeVisible();
    await expect(panel.getByText("Consultora Demo")).toBeVisible();

    // A modal dialog: the focus stays inside, Escape closes it and the focus goes back.
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      await expect(panel.locator(":focus")).toHaveCount(1);
    }
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(open).toBeFocused();
  });
}

test("from lg the sidebar is back and the ☰ menu is gone", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/home");

  await expect(sidebarOf(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "Abrir el menú" })).toBeHidden();
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const state of ["open", "folded"] as const) {
    test(`the shell has no accessibility violations, ${state}, in the ${colorScheme} theme`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/home");
      await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
      // Inicio streams in, after an outline that has its title already.
      await expect(page.getByRole("region", { name: "Te necesita" })).toBeVisible();
      if (state === "folded") {
        const fold = page.getByRole("button", { name: "Plegar la barra lateral" });
        await expectHydrated(fold);
        await fold.click();
        await expect.poll(() => widthOf(page)).toBe(56);
      }

      await expectNoAxeViolations(page);
    });
  }

  test(`the phone menu has no accessibility violations in the ${colorScheme} theme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/home");
    const open = page.getByRole("button", { name: "Abrir el menú" });
    await expectHydrated(open);
    await open.click();
    await expect(page.getByRole("dialog", { name: "Menú" })).toBeVisible();

    await expectNoAxeViolations(page);
  });
}

for (const state of ["open", "folded"] as const) {
  test(`signed in, the ${state} sidebar's foot holds the organization and the account's menu`, async ({
    page,
    signInAs,
  }) => {
    const { email } = await signInAs("owner");
    await page.goto("/home");
    const banner = page.getByRole("banner");
    const fold = page.getByRole("button", { name: "Plegar la barra lateral" });
    const organization = banner.getByRole("button", { name: /^Organización: / });
    const account = banner.getByRole("button", { name: /^Cuenta: / });
    await expect(account).toBeVisible();
    await expect(banner.getByRole("radiogroup", { name: "Tema" })).toHaveCount(0);
    if (state === "folded") {
      const avatar = account.locator("span[aria-hidden]").first();
      const before = await avatar.boundingBox();
      await expectHydrated(fold);
      await fold.click();
      await expect.poll(() => widthOf(page)).toBe(56);
      expect(await avatar.boundingBox()).toEqual(before);
    }
    // In this order, and inside the sidebar.
    const unfold = page.getByRole("button", { name: /^(Plegar|Desplegar) la barra/ });
    const boxes = await Promise.all(
      [organization, account, unfold].map(async (row) => (await row.boundingBox())!),
    );
    const tops = boxes.map(({ y }) => y);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    for (const { x, width } of boxes) expect(x + width).toBeLessThanOrEqual(await widthOf(page));

    await expectHydrated(organization);
    await organization.click();
    await expect(page.getByRole("menuitem", { name: "Ajustes de la organización" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(organization).toBeFocused();

    // By keyboard: the theme applies at once and the menu stays to choose another.
    await account.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await expect(menu.getByText(email)).toBeVisible();
    for (const [name, theme] of [
      ["Oscuro", "dark"],
      ["Claro", "light"],
    ] as const) {
      const option = menu.getByRole("menuitemradio", { name });
      await option.focus();
      await page.keyboard.press("Enter");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(option).toBeChecked();
      await expectNoAxeViolations(page, '[role="menu"]');
    }
    await page.keyboard.press("Escape");
    await expect(account).toBeFocused();
  });
}

test("a sign-out that does not happen says so beside the folded sidebar", async ({
  page,
  signInAs,
}) => {
  await signInAs("owner");
  await page.goto("/home");
  const fold = page.getByRole("button", { name: "Plegar la barra lateral" });
  await expectHydrated(fold);
  await fold.click();
  const account = page.getByRole("button", { name: /^Cuenta: / });
  const signOut = async () => {
    await account.click();
    await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
  };
  await page.route("**/api/auth/sign-out", (route) => route.abort());
  await signOut();

  const alert = page.getByRole("banner").getByRole("alert");
  await expect(alert).toHaveText("No se ha podido cerrar la sesión. Vuelve a intentarlo.");
  await expect(alert).toBeInViewport({ ratio: 1 });
  expect((await alert.boundingBox())!.x).toBeGreaterThanOrEqual(56);

  // Better Auth only signs out from NEXT_PUBLIC_APP_URL's origin, so the build must have the
  // address the tests open. Sent again once requests pass, it signs out: the theme takes the account's place.
  await page.unrouteAll();
  await signOut();
  await expect(account).toHaveCount(0);
  await expect(page.getByRole("banner").getByRole("radiogroup", { name: "Tema" })).toBeVisible();
});

test("a switch denied from the folded sidebar says so beside it, and then switches", async ({
  page,
  browser,
  database,
  signInAs,
}) => {
  const otherContext = await browser.newContext();
  const other = await signInAs("owner", { in: otherContext });
  const mine = await signInAs("owner");
  const otherName = `Synthetic ${randomUUID()}`;
  await database.query(`update auth.organization set name = $1 where id = $2`, [
    otherName,
    other.organizationId,
  ]);
  await database.query(
    `insert into auth.member (organization_id, user_id, role) values ($1, $2, 'viewer')`,
    [other.organizationId, mine.userId],
  );
  await page.goto("/home");
  const fold = page.getByRole("button", { name: "Plegar la barra lateral" });
  await expectHydrated(fold);
  await fold.click();
  const organization = page.getByRole("button", { name: /^Organización: / });
  await deny(page);
  await organization.click();
  await page.getByRole("menuitemradio", { name: otherName }).click();

  const alert = page.getByRole("banner").getByRole("alert");
  await expect(alert).toHaveText("No se ha podido cambiar de organización. Vuelve a intentarlo.");
  await expect(alert).toBeInViewport({ ratio: 1 });

  await page.unrouteAll();
  await organization.click();
  await page.getByRole("menuitemradio", { name: otherName }).click();
  await expect(page).toHaveURL(/\/organization$/);
  await expect(page.getByRole("heading", { level: 1, name: otherName })).toBeVisible();
  await otherContext.close();
});

async function openMenu(page: Page) {
  const open = page.getByRole("banner").getByRole("button", { name: "Abrir el menú" });
  await expectHydrated(open);
  await open.click();
  return page.getByRole("dialog", { name: "Menú" });
}

test("signed in, the phone's menu holds the organization, theme and account at its foot", async ({
  page,
  signInAs,
}) => {
  const { email } = await signInAs("owner");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/home");
  const panel = await openMenu(page);

  const sections = panel.getByRole("navigation", { name: "Secciones" });
  await expect(sections.getByRole("link")).toHaveText([
    "Inicio",
    "Proyectos",
    "Personas",
    "Organización",
  ]);
  const rows = [
    sections,
    panel.getByRole("button", { name: /^Organización: / }),
    panel.getByRole("radiogroup", { name: "Tema" }),
    panel.getByText(email),
    panel.getByRole("radiogroup", { name: "Idioma" }),
    panel.getByRole("button", { name: "Cerrar sesión" }),
  ];
  const boxes = await Promise.all(rows.map(async (row) => (await row.boundingBox())!));
  const tops = boxes.map(({ y }) => y);
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  for (const at of [1, 5]) expect(boxes[at]!.height).toBe(44);
  for (const row of rows) await expect(row).toBeInViewport({ ratio: 1 });
  await expectNoAxeViolations(page);

  // Its menu opens over the panel, and Escape closes only it.
  const organization = rows[1]!;
  await organization.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Ajustes de la organización" })).toBeVisible();
  await expectNoAxeViolations(page, '[role="menu"]');
  await page.keyboard.press("Escape");
  await expect(organization).toBeFocused();
  await expect(panel).toBeVisible();
});

test("from the phone's menu a sign-out that does not happen says so, and then signs out", async ({
  page,
  signInAs,
}) => {
  await signInAs("owner");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/home");
  const panel = await openMenu(page);
  const signOut = panel.getByRole("button", { name: "Cerrar sesión" });
  await page.route("**/api/auth/sign-out", (route) => route.abort());
  await signOut.click();

  const alert = panel.getByRole("alert");
  await expect(alert).toHaveText("No se ha podido cerrar la sesión. Vuelve a intentarlo.");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(signOut).toBeFocused();

  // Sent again once requests pass, it signs out, and the focus stays in the panel.
  await page.unrouteAll();
  await signOut.click();
  await expect(signOut).toHaveCount(0);
  await expect(panel.getByRole("button", { name: /^Organización: / })).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(panel.locator(":focus")).toHaveCount(1);
});

for (const from of ["/home", "/organization"] as const) {
  test(`from the phone's menu on ${from}, a switch denied says so, and then switches`, async ({
    page,
    browser,
    database,
    signInAs,
  }) => {
    const otherContext = await browser.newContext();
    const other = await signInAs("owner", { in: otherContext });
    const mine = await signInAs("owner");
    const otherName = `Synthetic ${randomUUID()}`;
    await database.query(`update auth.organization set name = $1 where id = $2`, [
      otherName,
      other.organizationId,
    ]);
    await database.query(
      `insert into auth.member (organization_id, user_id, role) values ($1, $2, 'viewer')`,
      [other.organizationId, mine.userId],
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(from);
    const panel = await openMenu(page);
    const organization = panel.getByRole("button", { name: /^Organización: / });
    await deny(page);
    await organization.click();
    await page.getByRole("menuitemradio", { name: otherName }).click();

    const alert = panel.getByRole("alert");
    await expect(alert).toHaveText("No se ha podido cambiar de organización. Vuelve a intentarlo.");
    await expect(alert).toBeInViewport({ ratio: 1 });

    await page.unrouteAll();
    await organization.click();
    await page.getByRole("menuitemradio", { name: otherName }).click();
    await expect(page).toHaveURL(/\/organization$/);
    // The panel closes, so the page it leads to can be read.
    await expect(panel).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: otherName })).toBeVisible();
    await otherContext.close();
  });
}
