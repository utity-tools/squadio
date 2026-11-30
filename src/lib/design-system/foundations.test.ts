import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { contrastRatio } from "@/lib/color/contrast";

import { COLUMNS, CONTRAST, DURATIONS, RADII, SPACING, TYPE } from "./foundations";

const css = readFileSync(path.join(__dirname, "../../app/globals.css"), "utf8");

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  return Object.fromEntries(
    [...css.slice(start, css.indexOf("\n}", start)).matchAll(/--([\w-]+):\s*([^;]+);/g)].map(
      ([, name, value]) => [name, value!.trim()],
    ),
  );
}

const light = tokens(":root");
const dark = { ...light, ...tokens(':root[data-theme="dark"]') };

/** The value a declaration of globals.css gives a token. */
const declared = (name: string) => new RegExp(`--${name}:\\s*([^;]+);`).exec(css)?.[1];

describe("the foundations the site shows", () => {
  it("measure the steps design-scale.test.ts allows", () => {
    expect(SPACING.map(({ rem }) => rem * 16)).toEqual([2, 4, 6, 8, 12, 16, 24, 32, 48]);
  });

  it.each(TYPE)("has text-$name as the app does", ({ name, size, line }) => {
    const [from, to] = size as readonly number[];
    const value = declared(`text-${name}`)!;
    if (to === undefined) expect(value).toBe(`${from}rem`);
    else expect(value).toMatch(new RegExp(`^clamp\\(${from}rem, .+, ${to}rem\\)$`));
    expect(Number(declared(`text-${name}--line-height`))).toBe(line);
  });

  it("shows every size of the scale", () => {
    const names = [...css.matchAll(/--text-([a-z]+):/g)].map(([, name]) => name);
    expect(TYPE.map(({ name }) => name as string).sort()).toEqual([...new Set(names)].sort());
  });

  it.each(CONTRAST)("tells $over on $under as it is", (pair) => {
    const ratio = (theme: Record<string, string>) =>
      Math.floor(contrastRatio(theme[pair.over]!, theme[pair.under]!) * 100) / 100;
    expect({ light: ratio(light), dark: ratio(dark) }).toEqual({
      light: pair.light,
      dark: pair.dark,
    });
    expect(Math.min(pair.light, pair.dark)).toBeGreaterThanOrEqual(pair.floor);
  });

  it.each(RADII)("has the radius $name as the app does", ({ name, rem }) => {
    const base = Number.parseFloat(declared("radius")!);
    const step = /([+-]) ([\d.]+)rem/.exec(declared(`radius-${name}`)!);
    const own = step ? base + Number(`${step[1]}${step[2]}`) : base;
    expect(own).toBe(rem);
  });

  it.each(DURATIONS)("has the duration $name as the app does", ({ name, ms }) => {
    expect(declared(`duration-${name}`)).toBe(`${ms}ms`);
  });

  it("has every column of the app", () => {
    const columns = [...css.matchAll(/--container-([a-z-]+):\s*([\d.]+)rem/g)].map(
      ([, name, rem]) => ({ name, rem: Number(rem) }),
    );
    expect([...COLUMNS].sort((a, b) => a.rem - b.rem)).toEqual(
      columns.sort((a, b) => a.rem - b.rem),
    );
  });
});
