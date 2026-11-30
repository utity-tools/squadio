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

  it("has no spacing but its steps", () => {
    // 7, 9, 10, 11 and 14 are room kept for something drawn over the padding: a unit, a close
    // button, an icon, the dock. They are only ever on one side.
    expect(
      offenders(
        /(?<![\w-])(?:gap(?:-[xy])?-(?:2\.5|3\.5|4\.5|5|7|9|10|11|14)|p[xy]?-(?:2\.5|3\.5|4\.5|5|7|9|10|11|14))(?![\w.])/g,
      ),
    ).toEqual([]);
  });

  it("writes no measure in px by hand", () => {
    expect(
      offenders(
        /(?<![\w-])-?(?:[whpm][xytblrse]?|size|gap(?:-[xy])?|(?:min|max)-[wh]|rounded|inset|top|bottom|left|right|start|end|space-[xy]|basis|leading)-\[[^\]]*\dpx[^\]]*\]/g,
      ),
    ).toEqual([]);
  });

  it("names its layers", () => {
    expect(offenders(/(?<![\w-])z-(?:\d+|\[[^\]]+\])/g)).toEqual([]);
  });

  it("has one red, and no shadow under what does not float", () => {
    expect(offenders(/(?<![\w-])(?:[a-z-]+:)*(?:bg|text|border|ring)-destructive[\w/-]*/g)).toEqual(
      [],
    );
    expect(offenders(/(?<![\w-])shadow-xs/g)).toEqual([]);
  });
});
