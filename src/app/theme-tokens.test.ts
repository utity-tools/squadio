import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { contrastRatio, mixOklab } from "@/lib/color/contrast";

// docs/design/canvas-brief.md, "Themes and contrast": text 4.5:1; UI components, icons, the focus
// ring and status badges 3:1; in both themes. ADR 0014: each status and the brand have a fill
// (icons, bars, badges, 3:1) and a -text token for words (4.5:1, also on the status's 12 % tint).

const css = readFileSync(path.join(__dirname, "globals.css"), "utf8");

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`globals.css has no "${selector}" block`);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value!.trim()]),
  );
}

const themes = { light: tokens(":root"), dark: tokens(':root[data-theme="dark"]') };

const statuses = ["status-ok", "status-warn", "status-bad"];
const surfaces = ["background", "card"];

const textPairs: [string, string][] = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["accent-foreground", "accent"],
  ["muted-foreground", "muted"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  // The table's selected row: its own text, the muted cells ("Nadie") and the plain foreground.
  ["selected-foreground", "selected"],
  ["muted-foreground", "selected"],
  ...statuses.map((status): [string, string] => [`${status}-foreground`, status]),
  // The primary button, the selection and the "Elegido" chip, at rest and on hover.
  ["brand-solid-foreground", "brand-solid"],
  ["brand-solid-foreground", "brand-solid-hover"],
  // The "Alternativa" chip (ADR 0017).
  ["alt-foreground", "alt"],
  ...[...statuses, "brand"].flatMap((fill) =>
    surfaces.map((surface): [string, string] => [`${fill}-text`, surface]),
  ),
];

const uiPairs: [string, string][] = [
  ...surfaces.map((surface): [string, string] => ["ring", surface]),
  ...surfaces.map((surface): [string, string] => ["input", surface]),
  ...[...statuses, "brand"].flatMap((fill) =>
    surfaces.map((surface): [string, string] => [fill, surface]),
  ),
  // The selected row's start bar.
  ["primary", "selected"],
  // A selected tree card's border.
  ...surfaces.map((surface): [string, string] => ["brand-solid", surface]),
  // An alternative's dot in a timeline (ADR 0017).
  ...surfaces.map((surface): [string, string] => ["alt", surface]),
];

describe.each(Object.entries(themes))("the %s theme", (_, theme) => {
  const ratio = (foreground: string, background: string) => {
    const [fg, bg] = [theme[foreground], theme[background]];
    if (!fg || !bg) throw new Error(`missing --${foreground} or --${background}`);
    return contrastRatio(fg, bg);
  };

  it.each(textPairs)("--%s on --%s reaches 4.5:1 for text", (foreground, background) => {
    expect(ratio(foreground, background)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(uiPairs)("--%s on --%s reaches 3:1 for UI", (foreground, background) => {
    expect(ratio(foreground, background)).toBeGreaterThanOrEqual(3);
  });

  // The brand's tint is the "Demo" chip's background.
  it.each([...statuses, "brand"])(
    "--%s-text reaches 4.5:1 on its tint, the fill over the page at 12 percent",
    (status) => {
      const [fill, text, page] = [theme[status], theme[`${status}-text`], theme.background];
      if (!fill || !text || !page)
        throw new Error(`missing --${status}, its -text or --background`);
      expect(contrastRatio(text, mixOklab(fill, page, 0.12))).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("sets the selected row apart from the page, not only by a hair", () => {
    // No WCAG floor for a background; 1.25:1 keeps it plainly visible on any screen.
    expect(ratio("selected", "background")).toBeGreaterThanOrEqual(1.25);
  });
});

// The destructive button's hover: its fill mixed with black, so its words stay at 4.5:1.
it.each(Object.entries(themes))(
  "keeps the red button's words readable on hover (%s)",
  (_, theme) => {
    expect(css).toContain(
      "--color-status-bad-hover: color-mix(in oklab, var(--status-bad) 90%, black);",
    );
    const hover = mixOklab(theme["status-bad"]!, "oklch(0 0 0)", 0.9);
    expect(contrastRatio(theme["status-bad-foreground"]!, hover)).toBeGreaterThanOrEqual(4.5);
  },
);

// The tints behind status chips, alerts and pending cards: the fill at 12 % over the page, the
// mix the contrast test above checks.
describe("tints", () => {
  it.each([
    ["ok", "status-ok"],
    ["warn", "status-warn"],
    ["bad", "status-bad"],
    ["brand", "brand"],
  ])("tint-%s mixes --%s at 12 percent over the page", (name, fill) => {
    expect(css).toMatch(
      new RegExp(
        `@utility tint-${name} {\\s*background-color: color-mix\\(in oklab, var\\(--${fill}\\) 12%, var\\(--background\\)\\);`,
      ),
    );
  });
});

// ADR 0014: depth means something. What you can drag or what floats has a shadow, darker in the
// dark theme with a hairline of light on top; structure is drawn with borders. Motion has four
// speeds and one curve, and stops for people who ask for reduced motion.
describe("depth and motion", () => {
  const elevations = ["elevation-xs", "elevation-sm", "elevation-md", "elevation-lg"];

  it.each(elevations)("--%s is set in the light theme", (elevation) => {
    expect(themes.light[elevation]).toMatch(/hsl\(var\(--shadow-color\)/);
  });

  it("darkens the shadows in the dark theme and lights their top edge", () => {
    expect(themes.dark["shadow-color"]).not.toBe(themes.light["shadow-color"]);
    expect(themes.dark.highlight).toMatch(/^inset 0 1px 0 0 oklch/);
  });

  it("has four durations and one easing curve", () => {
    expect(themes.light).toMatchObject({
      "duration-fast": "120ms",
      "duration-base": "180ms",
      "duration-layout": "240ms",
      "duration-count": "400ms",
      "motion-ease": "cubic-bezier(0.2, 0.8, 0.2, 1)",
    });
  });

  it("turns transitions and animations off for reduced motion", () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*{[^}]*transition-duration: 0ms !important;[^}]*animation-duration: 0ms !important;/,
    );
  });
});
