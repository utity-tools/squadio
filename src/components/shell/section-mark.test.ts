import { describe, expect, it } from "vitest";

import { sectionMark } from "./section-mark";

describe("sectionMark", () => {
  it.each(["home", "projects", "people", "organization"] as const)(
    "marks %s as the page on its own page",
    (section) => {
      expect(sectionMark(section, [section])).toBe(true);
    },
  );

  it("marks the section, not the page, on a page inside it", () => {
    expect(sectionMark("projects", ["projects", "p1"])).toBe("section");
    expect(sectionMark("projects", ["projects", "p1", "compare"])).toBe("section");
    expect(sectionMark("organization", ["organization", "members"])).toBe("section");
  });

  it("marks nothing elsewhere", () => {
    expect(sectionMark("people", ["projects", "people"])).toBe(false);
    expect(sectionMark("people", ["import"])).toBe(false);
    expect(sectionMark("home", [])).toBe(false);
  });
});
