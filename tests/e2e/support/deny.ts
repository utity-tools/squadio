import type { Page } from "@playwright/test";

/** Denies every Server Action, as Vercel's firewall does, from now on. */
export const deny = (page: Page) =>
  page.route("**/*", (route) =>
    route.request().method() === "POST" && route.request().headers()["next-action"]
      ? route.fulfill({ status: 403, contentType: "text/plain", body: "Forbidden" })
      : route.fallback(),
  );
