// @vitest-environment node
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { type Cell, type Change, type Comparison, compareScenarios } from "./compare";
import { PLAN_A, compared, guidePlans, planView, withoutRateAccess } from "./comparison.fixtures";
import { cellChanges, changes, headline, verdict, whatChanges } from "./reading";

// docs/domain.md, "Comparing scenarios", "What it shows first".

const timeAndMaterials = (comparison: Comparison): Comparison => ({
  ...comparison,
  project: { ...comparison.project, pricingModel: "time_and_materials" },
});

const value = (change: Change | null) =>
  change === null ? null : change.state === "change" ? change.value : change;

describe("verdict", () => {
  it("calls a positive difference better, a negative one worse and 0 no change", () => {
    expect(verdict({ state: "change", value: 1 })).toBe("better");
    expect(verdict({ state: "change", value: -1 })).toBe("worse");
    expect(verdict({ state: "change", value: 0 })).toBe("same");
  });

  it("has none in the baseline or without a difference", () => {
    expect(verdict(null)).toBeNull();
    expect(verdict({ state: "missing", in: "column" })).toBeNull();
  });

  it("reads a margin's % when its amount does not move", () => {
    const zero = { state: "change", value: 0 } as const;
    expect(verdict(zero, { state: "change", value: 120 })).toBe("better");
    expect(verdict(zero, { state: "change", value: -120 })).toBe("worse");
    expect(verdict(zero, { state: "missing", in: "baseline" })).toBe("same");
  });
});

describe("headline", () => {
  it("leads with the effective rate at a fixed price, net margin next to it", () => {
    const head = headline(compareScenarios(guidePlans()));
    expect(head?.lead).toBe("effectiveRate");
    expect(head?.other).toBe("netMargin");
    expect(head?.columns.map(({ lead }) => lead.figure)).toEqual([8205, 8205, 9846]);
    expect(head?.columns.map(({ lead }) => value(lead.change))).toEqual([null, 0, 1641]);
    expect(head?.columns.map(({ verdict }) => verdict)).toEqual([null, "same", "better"]);
    expect(head?.columns.map(({ other }) => other.figure)).toEqual([6020895, 7323896, 8292029]);
    expect(head?.columns.map(({ otherPercent }) => otherPercent?.figure)).toEqual([
      3010, 3662, 4146,
    ]);
    expect(head?.columns.map(({ leadPercent }) => leadPercent)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(head?.columns.map(({ status }) => status)).toEqual(["green", "green", "green"]);
  });

  it("leads with net margin and its % in T&M, the effective rate next to it", () => {
    const head = headline(timeAndMaterials(compareScenarios(guidePlans())));
    expect(head?.lead).toBe("netMargin");
    expect(head?.other).toBe("effectiveRate");
    expect(head?.columns.map(({ lead }) => value(lead.change))).toEqual([null, 1303001, 2271134]);
    expect(head?.columns.map(({ leadPercent }) => value(leadPercent?.change ?? null))).toEqual([
      null,
      652,
      1136,
    ]);
    expect(head?.columns.map(({ verdict }) => verdict)).toEqual([null, "better", "better"]);
    expect(head?.columns.map(({ otherPercent }) => otherPercent)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("gives no verdict when a column misses its leading figure", () => {
    const head = headline(timeAndMaterials(compareScenarios(guidePlans({ unrated: ["junior"] }))));
    expect(head?.columns[1]?.lead.change).toEqual({ state: "missing", in: "column" });
    expect(head?.columns[1]?.verdict).toBeNull();
    expect(head?.columns[1]?.status).toBeNull();
    expect(head?.columns[2]?.verdict).toBe("better");
  });

  it("has no figure without rate access", () => {
    const plans = guidePlans().map((plan) => ({ ...plan, view: withoutRateAccess(plan.view) }));
    expect(headline(compareScenarios(plans))).toBeNull();
  });
});

describe("changes", () => {
  const cell = (change: Change | null): Cell => ({ figure: 0, change });

  it("reads one cell: not in the baseline, not at 0, always when missing", () => {
    expect(cellChanges(cell(null))).toBe(false);
    expect(cellChanges(cell({ state: "change", value: 0 }))).toBe(false);
    expect(cellChanges(cell({ state: "change", value: 3 }))).toBe(true);
    expect(cellChanges(cell({ state: "missing", in: "column" }))).toBe(true);
  });

  it("is false when every difference is 0", () => {
    expect(changes([cell(null), cell({ state: "change", value: 0 })])).toBe(false);
  });

  it("is true when a difference is not 0 or is missing", () => {
    expect(changes([cell(null), cell({ state: "change", value: -1 })])).toBe(true);
    expect(changes([cell(null), cell({ state: "missing", in: "both" })])).toBe(true);
  });

  it("never folds a line with a difference other than 0", () => {
    const change = fc.oneof(
      fc.constant(null),
      fc.integer().map((v): Change => ({ state: "change", value: v })),
      fc.constantFrom<Change>(
        { state: "missing", in: "column" },
        { state: "missing", in: "baseline" },
        { state: "missing", in: "both" },
      ),
    );
    fc.assert(
      fc.property(fc.array(change, { maxLength: 3 }), (list) => {
        if (changes(list.map(cell))) return;
        expect(list.every((c) => c === null || (c.state === "change" && c.value === 0))).toBe(true);
      }),
    );
  });
});

describe("whatChanges: the comparison examples", () => {
  const what = whatChanges(compareScenarios(guidePlans()));

  it("keeps the money lines that move and folds revenue and the extra costs", () => {
    expect([...what.money].sort()).toEqual(
      [
        "buffer",
        "directCost",
        "directMargin",
        "effectiveRate",
        "netMargin",
        "overhead",
        "staffCost",
        "totalCost",
      ].sort(),
    );
    expect(what.status).toBe(false);
    expect(what.extraCostList).toBe(false);
  });

  it("keeps the categories that enter or leave a team", () => {
    expect([...what.categoryCosts].sort()).toEqual(["devops", "frontend", "junior"]);
    expect([...what.categoryHours].sort()).toEqual(["devops", "frontend", "junior"]);
    expect(what.hours).toEqual({ nominal: true, effective: true });
    expect([...what.openRoles]).toEqual([]);
  });

  it("keeps the people who enter, leave or change", () => {
    expect([...what.people].sort()).toEqual(["devops-1", "frontend-1", "junior-1"]);
  });

  it("counts the lines it folds", () => {
    // Revenue, extra costs, status, the extra costs' list; PM and Senior's cost, two hours each;
    // PM and Senior as people.
    expect(what.same).toBe(4 + 2 + 2 * 2 + 2);
    expect(what.kept).toBe(8 + 3 + 2 + 3 * 2 + 3);
  });

  it("keeps nothing when two scenarios hold the same team", () => {
    const what = whatChanges(
      compareScenarios([
        compared("A", planView("Plan A", PLAN_A, { chosen: true })),
        compared("A2", planView("Plan A2", PLAN_A)),
      ]),
    );
    expect(what.kept).toBe(0);
    expect(what.same).toBeGreaterThan(0);
  });

  it("keeps a line whose difference is missing", () => {
    const partial = whatChanges(compareScenarios(guidePlans({ unrated: ["junior"] })));
    expect(partial.status).toBe(true);
    expect(partial.money.has("netMargin")).toBe(true);
  });

  it("without rate access, keeps only hours and people", () => {
    const plans = guidePlans().map((plan) => ({ ...plan, view: withoutRateAccess(plan.view) }));
    const open = whatChanges(compareScenarios(plans));
    expect(open.money.size).toBe(0);
    expect(open.categoryCosts.size).toBe(0);
    expect(open.status).toBe(false);
    expect(open.same).toBe(2 * 2 + 2);
  });

  it("keeps an open role's category when its count or hours move", () => {
    const open = PLAN_A.map((seat) =>
      seat.category === "devops" ? { ...seat, person: null } : seat,
    );
    const comparison = compareScenarios([
      compared("A", planView("Plan A", PLAN_A, { chosen: true })),
      compared("D", planView("Plan D", open)),
    ]);
    const what = whatChanges(comparison);
    expect([...what.openRoles]).toEqual(["devops"]);
    expect([...what.people]).toEqual(["devops-1"]);
    expect(what.money.size).toBe(0);
    expect(what.categoryHours.size).toBe(0);
  });
});
