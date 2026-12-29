import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { PLATE_NAMES, plateSrc } from "@/lib/landing/visuals";

import { type Film, ROLE_COVERED, liveFiguresFilm } from "./films";

// public/film and public/landing are cached for a year as immutable, so each render gets a new
// name; these keep every name the pages ask for in step with a file that exists.

const served = (src: string) => existsSync(join(process.cwd(), "public", src));
const files = ({ av1, h264, phone, first, last }: Film) => [
  av1.src,
  h264.src,
  ...(phone ? [phone.av1.src, phone.h264.src] : []),
  first,
  last,
];

describe("the pictures the pages ask for", () => {
  it("are all in public/film", () => {
    for (const film of [ROLE_COVERED, liveFiguresFilm("es"), liveFiguresFilm("en")]) {
      for (const src of files(film)) expect(served(src), src).toBe(true);
    }
  });

  it("are all in public/landing, in both languages", () => {
    for (const name of PLATE_NAMES) {
      for (const locale of ["es", "en"]) {
        expect(served(plateSrc(name, locale)), plateSrc(name, locale)).toBe(true);
      }
    }
  });
});
