import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { contrastRatio } from "@/lib/color/contrast";

// The landing's stage (ADR 0018) is always dark: every grey of text, the spark that colours key
// words and the light buttons and cards must read at 4.5:1 on the surface they sit on.

const css = readFileSync(path.join(__dirname, "globals.css"), "utf8");
const color = (name: string) => {
  const value = new RegExp(`--color-${name}:\\s*([^;]+);`).exec(css)?.[1];
  if (!value) throw new Error(`globals.css has no --color-${name}`);
  return value.trim();
};

const text = ["stage-ink", "stage-body", "stage-muted", "stage-faint", "spark-tint"];
const spark = ["spark-from", "spark-via", "spark-to"];

describe("the landing's stage", () => {
  for (const surface of ["stage", "stage-raised"]) {
    for (const ink of [...text, ...spark]) {
      it(`${ink} reads at 4.5:1 on ${surface}`, () => {
        expect(contrastRatio(color(ink), color(surface))).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it("the light button's text reads at 4.5:1", () => {
    expect(contrastRatio(color("stage"), color("stage-pill"))).toBeGreaterThanOrEqual(4.5);
  });

  for (const card of ["principle-from", "principle-via", "principle-to"]) {
    it(`the principle card's text reads at 4.5:1 on ${card}`, () => {
      expect(contrastRatio(color("stage"), color(card))).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("unlit words are dim, below 3:1, so the lit ones stand out", () => {
    expect(contrastRatio(color("stage-unlit"), color("stage"))).toBeLessThan(3);
  });
});
