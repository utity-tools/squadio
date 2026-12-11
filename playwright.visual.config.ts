import { defineConfig, devices } from "@playwright/test";

/**
 * Compared screenshots (ADR 0019, Base E): key screens at a desk and on a phone, light and dark,
 * against the pictures in `tests/visual/__screenshots__`. Run it as `pnpm test:visual`, which
 * serves a production build from this machine and runs the browser in CI's Linux image, as CI's
 * visual job does: a picture taken on one matches the other pixel for pixel. Only screens that do
 * not follow today's date: the demo's Customer portal has fixed dates.
 */
if (process.platform !== "linux") {
  throw new Error("Compared screenshots are taken in Linux only: run pnpm test:visual.");
}

export default defineConfig({
  testDir: "./tests/visual",
  snapshotPathTemplate: "{testDir}/__screenshots__/{projectName}/{arg}{ext}",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    // Stills, not films: the landing's and the sign-in's backgrounds show their last frame.
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  expect: {
    // On a laptop the amd64 image runs emulated: a long page needs time to settle.
    timeout: 15_000,
    toHaveScreenshot: { animations: "disabled", caret: "hide", scale: "css" },
  },
  projects: [
    {
      name: "desk",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
    {
      // As the E2E phone project (ADR 0019): touch, so `pointer-coarse:` styles apply.
      name: "phone",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 375, height: 812 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
