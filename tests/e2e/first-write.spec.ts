import { randomUUID } from "node:crypto";

import type { Page, Request } from "@playwright/test";
import type { Pool } from "pg";

import { copyId } from "@/lib/visitors/copy-id";

import { expectNoAxeViolations } from "./support/axe";
import { expectHydrated } from "./support/hydration";
import { SESSION_COOKIE } from "./support/session";
import { expect, test } from "./support/signed-in";

// ADR 0011, amended 2026-12-01: only a request the firewall counts makes a visitor's copy. Here the
// whole way is real: the browser's cookies, Next's parsing, Better Auth and the database. Whether a
// copy was made is told by the cookie it sets, since other tests make copies at the same time.
const GUIDE_SCENARIO = "6d656d6f-0000-4000-8000-000000000200";
const VISITOR_COOKIE = "squadio_visitor";

const node = (page: Page, name: string) =>
  page
    .getByRole("application", { name: "Árbol del equipo" })
    .getByRole("button", { name: new RegExp(`^${name}\\s*,`) });

async function openTree(page: Page, scenarioId = GUIDE_SCENARIO) {
  await page.goto(`/scenarios/${scenarioId}?view=tree`);
  await expect(node(page, "Project manager")).toBeVisible();
  await expectHydrated(node(page, "Project manager"));
}

/** Removes an assignment with its menu, from the keyboard, and returns the save it sends. */
async function remove(page: Page, name: string): Promise<Request> {
  const save = page.waitForRequest((request) => "next-action" in request.headers());
  await node(page, name).focus();
  await page.keyboard.press("Enter");
  const item = page.getByRole("menuitem", { name: "Quitar del equipo" });
  await expect(page.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(item).toBeFocused();
  await page.keyboard.press("Enter");
  return save;
}

const cookieNames = async (page: Page) =>
  (await page.context().cookies()).map((cookie) => cookie.name);

async function setSession(page: Page, value: string, baseURL: string | undefined) {
  if (!baseURL) throw new Error("expected the config's baseURL");
  await page
    .context()
    .addCookies([{ name: SESSION_COOKIE, value, url: baseURL, httpOnly: true, sameSite: "Lax" }]);
}

const ended = (page: Page) => page.getByRole("alertdialog", { name: "Tu sesión ha terminado" });

test("a forged session makes no copy, and the demo can be edited once it is cleared", async ({
  page,
  baseURL,
}) => {
  await setSession(page, "forged", baseURL);
  await openTree(page);
  await remove(page, "Tech lead");

  await expect(ended(page)).toBeVisible();
  // Sign-up is off here: the sign-in page has no buttons, so nothing leads to it.
  await expect(ended(page)).toContainText("Puedes abrir la demo sin cuenta.");
  await expect(ended(page).getByRole("link", { name: "Entrar" })).toHaveCount(0);
  await expect(ended(page).getByRole("link", { name: "Abrir la demo" })).toBeFocused();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAxeViolations(page);
  }
  expect(await cookieNames(page)).not.toContain(VISITOR_COOKIE);
  expect(await cookieNames(page)).not.toContain(SESSION_COOKIE);

  // Back to the demo, now as a visitor without a session: the edit is saved in a copy.
  await ended(page).getByRole("link", { name: "Abrir la demo" }).click();
  await expect(ended(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/scenarios/${GUIDE_SCENARIO}$`));
  await openTree(page);
  await remove(page, "Tech lead");
  await expect(page).not.toHaveURL(new RegExp(GUIDE_SCENARIO));
  expect(await cookieNames(page)).toContain(VISITOR_COOKIE);
});

/** Ends the member's sessions without its browser knowing: they expire, or they are deleted. */
const ENDED = {
  expired: (database: Pool, userId: string) =>
    database.query(
      `update auth.session set expires_at = now() - interval '1 minute' where user_id = $1`,
      [userId],
    ),
  "signed out elsewhere": (database: Pool, userId: string) =>
    database.query(`delete from auth.session where user_id = $1`, [userId]),
};

for (const [label, end] of Object.entries(ENDED)) {
  test(`a session ${label} makes no copy of the demo`, async ({ page, signInAs, database }) => {
    const { userId } = await signInAs("member");
    await openTree(page);
    await end(database, userId);
    await remove(page, "Tech lead");

    await expect(ended(page)).toBeVisible();
    expect(await cookieNames(page)).not.toContain(VISITOR_COOKIE);
    expect(await cookieNames(page)).not.toContain(SESSION_COOKIE);
  });
}

test("a session expired on its own scenario leads nowhere while sign-up is off", async ({
  page,
  signInAs,
  database,
}) => {
  const { userId, organizationId } = await signInAs("member");
  const own = copyId(GUIDE_SCENARIO, organizationId);
  await openTree(page, own);
  await ENDED.expired(database, userId);
  await remove(page, "Tech lead");

  // Clearing the cookie draws the page again, which is not found without the session.
  await expect(
    page.getByRole("heading", { level: 1, name: "No encontramos esta página" }),
  ).toBeVisible();
  await expectNoAxeViolations(page);
  // The whole answer is in by now: «Entrar» streams in with the page when it is offered.
  await page.reload({ waitUntil: "load" });
  await expect(
    page.getByRole("heading", { level: 1, name: "No encontramos esta página" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Entrar" })).toHaveCount(0);
  expect(await cookieNames(page)).not.toContain(VISITOR_COOKIE);
});

test("a member and an account without an organization make no copy of the demo", async ({
  page,
  signInAs,
  signInAsNewcomer,
}) => {
  for (const signIn of [() => signInAs("member"), () => signInAsNewcomer()]) {
    await signIn();
    await openTree(page);
    await remove(page, "Tech lead");
    const dialog = page.getByRole("alertdialog", {
      name: "La demo no se guarda con la sesión iniciada",
    });
    await expect(dialog).toBeVisible();
    await expectNoAxeViolations(page);
    await dialog.getByRole("button", { name: "Seguir sin guardar" }).click();
    expect(await cookieNames(page)).not.toContain(VISITOR_COOKIE);
  }
});

test("a signed-in member saves well past ten times in a row in their own scenario", async ({
  page,
  signInAs,
}) => {
  const { organizationId } = await signInAs("member");
  await openTree(page, copyId(GUIDE_SCENARIO, organizationId));
  const saved = page
    .getByRole("region", { name: "Datos del escenario" })
    .getByText("Guardado", { exact: true });
  await remove(page, "Tech lead");
  await expect(saved).toBeVisible();
  for (let i = 0; i < 12; i++) {
    const answered = page.waitForResponse(
      (response) => "next-action" in response.request().headers(),
    );
    await page.keyboard.press(i % 2 === 0 ? "Control+z" : "Control+Shift+z");
    expect((await answered).status()).toBe(200);
    await expect(saved).toBeVisible();
  }
  expect(await cookieNames(page)).not.toContain(VISITOR_COOKIE);
});

/** The id of the save action and the save the guide scenario sends, without sending it. */
async function capturedSave(page: Page) {
  await page.route("**/scenarios/**", (route) =>
    "next-action" in route.request().headers() ? route.abort() : route.fallback(),
  );
  await openTree(page);
  const request = await remove(page, "Tech lead");
  const action = request.headers()["next-action"];
  const body = request.postData();
  if (!action || !body) throw new Error("expected a save");
  await page.unrouteAll();
  return { action, body };
}

/** The `Set-Cookie` headers of an answer. */
const setCookies = (headers: { name: string; value: string }[]) =>
  headers.filter(({ name }) => name.toLowerCase() === "set-cookie").map(({ value }) => value);
const claimsACopy = (value: string) =>
  new RegExp(`^${VISITOR_COOKIE}=[A-Za-z0-9_-]{43};`).test(value);

test("a save sent by hand makes a copy only when the firewall counts it", async ({
  page,
  playwright,
  baseURL,
}) => {
  const { action, body } = await capturedSave(page);
  const url = `${baseURL}/scenarios/${GUIDE_SCENARIO}`;
  /** Sends it from a clean client each time, as a script would, and tells whether a copy was made. */
  const makesACopy = async (options: {
    headers?: Record<string, string>;
    data?: string;
    multipart?: FormData;
  }) => {
    const client = await playwright.request.newContext();
    const response = await client.post(url, { maxRedirects: 0, ...options });
    const made = setCookies(response.headersArray()).some(claimsACopy);
    await client.dispose();
    return made;
  };
  const asAction = (cookie?: string) => ({
    headers: {
      accept: "text/x-component",
      "content-type": "text/plain;charset=UTF-8",
      "next-action": action,
      origin: baseURL ?? "",
      ...(cookie === undefined ? {} : { cookie }),
    },
    data: body,
  });

  // Cookies Next cannot decode or does not parse are still there for the firewall.
  for (const cookie of [
    `${VISITOR_COOKIE}=%`,
    `${VISITOR_COOKIE}=${randomUUID()}`,
    `${SESSION_COOKIE}=%`,
    `${SESSION_COOKIE}=forged`,
    `__Secure-${SESSION_COOKIE}=forged`,
    `__Secure-${SESSION_COOKIE}=%`,
  ]) {
    expect(await makesACopy(asAction(cookie)), cookie).toBe(false);
  }

  // The same action as a form, with its arguments bound: no Next-Action header. React decodes it.
  const form = new FormData();
  form.set("$ACTION_REF_1", "");
  form.set("$ACTION_1:0", JSON.stringify({ id: action, bound: "$@1" }));
  form.set("$ACTION_1:1", body);
  expect(await makesACopy({ headers: { origin: baseURL ?? "" }, multipart: form })).toBe(false);

  // The control, so none of the above passes for being malformed: the plain one makes a copy.
  expect(await makesACopy(asAction())).toBe(true);
});
