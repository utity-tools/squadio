// @vitest-environment node
import { describe, expect, it } from "vitest";

import { PLAN_A, PLAN_B, RATES } from "@/lib/comparison/comparison.fixtures";
import type { Undetermined } from "@/lib/costing/calculate-scenario";

import { buildRevision } from "./build-revision";
import { revisionSide, sideMargin } from "./choice-side";
import { planSource } from "./revision.fixtures";

const scenario = { id: "plan-a", name: "Plan A (today's name)" };

describe("revisionSide: a side of a choice (docs/domain.md, «The two face to face»)", () => {
  it("names the scenario as it is today, the revision's number and its stored net margin", () => {
    const { restricted } = buildRevision(planSource("Plan A", PLAN_A));
    expect(revisionSide({ scenario, number: 2, restricted }, 2500)).toEqual({
      scenario,
      number: 2,
      netMarginCents: 6_020_895,
      netMarginBasisPoints: 3010,
      status: "green",
    });
  });

  it("judges the status against today's target, never moving the figures", () => {
    const { restricted } = buildRevision(planSource("Plan A", PLAN_A));
    expect(revisionSide({ scenario, number: 2, restricted }, 3500)).toMatchObject({
      netMarginCents: 6_020_895,
      netMarginBasisPoints: 3010,
      status: "amber",
    });
  });

  it("keeps an undetermined net margin with what it misses, and no status", () => {
    const rates = RATES.filter((rate) => rate.categoryId !== "junior");
    const { restricted } = buildRevision(planSource("Plan B", PLAN_B, { rates }));
    const missing = { undetermined: [{ code: "missingRate", categoryIds: ["junior"] }] };
    expect(revisionSide({ scenario, number: 1, restricted }, 2500)).toEqual({
      scenario,
      number: 1,
      netMarginCents: missing,
      netMarginBasisPoints: missing,
      status: null,
    });
  });
});

describe("sideMargin: a side's margin as the rail reads it", () => {
  const side = {
    scenario: { id: "s", name: "Plan A" },
    number: 1,
    status: null,
  } as const;

  it("keeps a determined margin and its %", () => {
    expect(
      sideMargin({ ...side, netMarginCents: 1200, netMarginBasisPoints: 2500, status: "green" }),
    ).toEqual({ netMarginCents: 1200, netMarginBasisPoints: 2500, status: "green" });
  });

  it("says a margin % without revenue does not apply", () => {
    expect(sideMargin({ ...side, netMarginCents: -300, netMarginBasisPoints: null })).toEqual({
      netMarginCents: -300,
      netMarginBasisPoints: { state: "notApplicable", reason: "noRevenue" },
      status: null,
    });
  });

  it("says what an undetermined margin misses, without naming categories by id", () => {
    const undetermined: Undetermined = {
      undetermined: [{ code: "missingPrice" }, { code: "missingRate", categoryIds: ["c"] }],
    };
    const missing = {
      state: "undetermined",
      missing: { categories: [], rates: "cost", price: true, period: false },
    };
    expect(
      sideMargin({ ...side, netMarginCents: undetermined, netMarginBasisPoints: undetermined }),
    ).toEqual({ netMarginCents: missing, netMarginBasisPoints: missing, status: null });
  });
});
