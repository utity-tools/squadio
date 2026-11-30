import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import en from "../../../messages/design-system/en.json";
import es from "../../../messages/design-system/es.json";
import { SITE_PAGES, matches } from "./site-index";

const sections = SITE_PAGES.flatMap((page) => page.sections.map((section) => ({ ...section })));
const app = path.join(__dirname, "../../app/[locale]/design-system");

describe("the design system's index", () => {
  it("gives each section an id and a code of its own", () => {
    expect(new Set(sections.map(({ id }) => id)).size).toBe(sections.length);
    expect(new Set(sections.map(({ code }) => code)).size).toBe(sections.length);
    expect(sections.filter(({ code }) => !/^[A-Z]-\d{2}$/.test(code))).toEqual([]);
  });

  it("starts every code of a page with the same letter, and no other page's", () => {
    const letters = SITE_PAGES.map(({ sections }) => new Set(sections.map(({ code }) => code[0])));
    expect(letters.map((set) => set.size)).toEqual(SITE_PAGES.map(() => 1));
    expect(new Set(letters.flatMap((set) => [...set])).size).toBe(SITE_PAGES.length);
  });

  it.each(SITE_PAGES.map(({ slug }) => slug))("has a route for %s", (slug) => {
    expect(existsSync(path.join(app, slug, "page.tsx"))).toBe(true);
  });

  it.each([
    ["es", es],
    ["en", en],
  ])("has the words of every page and section, and no others, in %s", (_, { DesignSystem }) => {
    expect(Object.keys(DesignSystem.pages).sort()).toEqual(
      SITE_PAGES.map(({ slug }) => slug as string).sort(),
    );
    expect(Object.keys(DesignSystem.sections).sort()).toEqual(
      sections.map(({ id }) => id as string).sort(),
    );
  });
});

describe("a search of the index", () => {
  it("ignores accents, case and the spaces around", () => {
    expect(matches(" tipografia ", ["Color", "Tipografía"])).toBe(true);
    expect(matches("F-0", ["f-02"])).toBe(true);
  });

  it("finds nothing the texts do not hold", () => {
    expect(matches("margen", ["Color", "Tipografía"])).toBe(false);
  });

  it("shows everything when it is empty", () => {
    expect(matches("  ", ["Color"])).toBe(true);
  });
});
