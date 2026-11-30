import { describe, expect, it } from "vitest";

import { CHANGE_AREAS, changesByArea } from "./change-areas";
import type { Change } from "./change-check";

// docs/domain.md, "Choosing a revision", and ADR 0017: the merge box shows the change check by
// area, every area once, whether something changed in it or not. Synthetic data only.

const EVERY_KIND: { [Kind in Change["kind"]]: Extract<Change, { kind: Kind }> } = {
  team: { kind: "team", added: 1, removed: 0, changed: 0 },
  rate: { kind: "rate", category: { id: "c", name: "DevOps" }, then: null, now: null },
  load: { kind: "load", person: { id: "p", name: "Person p" }, now: true, weeks: 2 },
  extraCosts: { kind: "extraCosts" },
  pricingModel: { kind: "pricingModel", then: "fixed", now: "timeAndMaterials" },
  price: { kind: "price", then: 100, now: 200 },
  plannedPeriod: { kind: "plannedPeriod", then: null, now: null },
  overhead: { kind: "overhead", then: 1500, now: 1600 },
  buffer: { kind: "buffer", then: 500, now: 600 },
  availability: {
    kind: "availability",
    then: { netAnnualHours: 1700, calendarWorkingHours: 2000 },
    now: { netAnnualHours: 1710, calendarWorkingHours: 2000 },
  },
  rulesVersion: { kind: "rulesVersion", then: 1, now: 2 },
};

const kinds = (changes: readonly Change[]) =>
  changesByArea(changes).map(({ area, changes: found }) => [area, found.map(({ kind }) => kind)]);

describe("changesByArea", () => {
  it("lists every area once, in order, when nothing changed", () => {
    expect(changesByArea([])).toEqual(CHANGE_AREAS.map((area) => ({ area, changes: [] })));
  });

  it("puts each kind of change in its area", () => {
    expect(kinds(Object.values(EVERY_KIND))).toEqual([
      ["team", ["team"]],
      ["rates", ["rate"]],
      ["load", ["load"]],
      ["extraCosts", ["extraCosts"]],
      [
        "conditions",
        ["pricingModel", "price", "plannedPeriod", "overhead", "buffer", "availability"],
      ],
      ["rules", ["rulesVersion"]],
    ]);
  });

  it("keeps the check's order within an area, and loses no change", () => {
    const changes: Change[] = [
      { ...EVERY_KIND.load, person: { id: "b", name: "Person b" } },
      EVERY_KIND.buffer,
      { ...EVERY_KIND.load, person: { id: "a", name: "Person a" } },
    ];
    const byArea = changesByArea(changes);

    expect(byArea.find(({ area }) => area === "load")?.changes).toEqual([changes[0], changes[2]]);
    expect(byArea.flatMap(({ changes: found }) => found)).toHaveLength(changes.length);
  });
});
