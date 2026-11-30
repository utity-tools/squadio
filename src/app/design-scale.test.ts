import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

// The v0.7 system: sizes come from the scale, in rem. A hairline (a border, an outline, a shadow's
// offset) is a device's line, not a measure, and may stay in px; the canvas draws in px too.

const root = path.join(__dirname, "..");
const files = ["components", "app"].flatMap((folder) =>
  readdirSync(path.join(root, folder), { recursive: true, encoding: "utf8" })
    .map((file) => path.join(folder, file))
    .filter((file) => file.endsWith(".tsx") && !file.includes(".test."))
    .filter((file) => !/[\\/](lab|landing)[\\/]/.test(file)),
);

function offenders(pattern: RegExp) {
  return files.flatMap((file) =>
    [...readFileSync(path.join(root, file), "utf8").matchAll(pattern)].map(
      ([found]) => `${file}: ${found}`,
    ),
  );
}

describe("the design scale", () => {
  it("has no text size but its seven", () => {
    expect(
      offenders(/(?<![\w-])text-(?:xs|sm|base|lg|\d?xl|micro|\[[\d.]+(?:px|rem)\])(?![\w-])/g),
    ).toEqual([]);
  });
});
