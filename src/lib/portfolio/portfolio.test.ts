// @vitest-environment node
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { marginOf, projectMargin, shownScenario } from "./portfolio";
import type { ScenarioMoney } from "./portfolio";
import { categories, missing, onTarget, project, scenario } from "./portfolio.fixtures";

// docs/domain.md, "A project's margin".

const nameOf = (id: string) => {
  const found = categories.find((category) => category.id === id);
  if (!found) throw new Error(`Unknown category ${id}`);
  return found.name;
};

describe("shownScenario", () => {
  it("shows the chosen scenario, wherever it sits", () => {
    const chosen = scenario("b", { chosen: true });

    expect(shownScenario(project("p", [scenario("a"), chosen, scenario("c")]))).toEqual({
      state: "chosen",
      scenario: chosen,
    });
  });

  it("shows the only scenario when none is chosen, marked as not chosen", () => {
    const only = scenario("a");

    expect(shownScenario(project("p", [only]))).toEqual({ state: "only", scenario: only });
  });

  it("shows none of two or more unchosen scenarios, only how many there are", () => {
    expect(shownScenario(project("p", [scenario("a"), scenario("b")]))).toEqual({
      state: "unchosen",
      count: 2,
    });
  });

  it("shows nothing for a project without scenarios", () => {
    expect(shownScenario(project("p", []))).toEqual({ state: "unchosen", count: 0 });
  });
});

describe("marginOf", () => {
  it("gives a complete result's net margin, its percent and status", () => {
    expect(marginOf(onTarget, nameOf, "fixed")).toEqual({
      netMarginCents: 6_335_600,
      netMarginBasisPoints: 3170,
      status: "green",
    });
  });

  it("says what a pending margin misses, by category name, with no status", () => {
    const pending = {
      state: "undetermined",
      missing: { categories: ["DevOps Engineer"], rates: "cost", price: true, period: false },
    };

    expect(marginOf(missing(["devops"], { price: true }), nameOf, "fixed")).toEqual({
      netMarginCents: pending,
      netMarginBasisPoints: pending,
      status: null,
    });
  });

  it("says a time-and-materials margin misses both the cost and the sell rate", () => {
    expect(marginOf(missing(["devops"]), nameOf, "time_and_materials").netMarginCents).toEqual({
      state: "undetermined",
      missing: { categories: ["DevOps Engineer"], rates: "both", price: false, period: false },
    });
  });

  it("says a margin % does not apply without revenue", () => {
    const noRevenue = { ...onTarget, netMarginCents: -50_000, netMarginBasisPoints: null };

    expect(marginOf(noRevenue, nameOf, "fixed").netMarginBasisPoints).toEqual({
      state: "notApplicable",
      reason: "noRevenue",
    });
  });
});

describe("projectMargin", () => {
  it("is the shown scenario's margin, chosen or only", () => {
    const shown = projectMargin(project("p", [scenario("a")]), nameOf);

    expect(shown).toEqual(marginOf(onTarget, nameOf, "fixed"));
  });

  it("is the range of several unchosen scenarios, from the lowest to the highest, never one picked among them", () => {
    const low = { ...onTarget, netMarginCents: 1_200_000, marginStatus: "amber" as const };
    const high = { ...onTarget, netMarginCents: 5_400_000 };

    expect(
      projectMargin(
        project("p", [scenario("a", { money: high }), scenario("b", { money: low })]),
        nameOf,
      ),
    ).toEqual({ range: { lowCents: 1_200_000, highCents: 5_400_000 }, status: "amber" });
  });

  it("gives a range the worst status of its scenarios: a loss, under target, on target, then none", () => {
    const loss = { ...onTarget, netMarginCents: -300_000, marginStatus: "red" as const };
    const noStatus = { ...onTarget, netMarginBasisPoints: 0, marginStatus: null };
    const range = (...money: ScenarioMoney[]) =>
      projectMargin(
        project(
          "p",
          money.map((m, i) => scenario(`s${i}`, { money: m })),
        ),
        nameOf,
      );

    expect(range(onTarget, loss, { ...onTarget, marginStatus: "amber" })).toMatchObject({
      status: "red",
    });
    expect(range(noStatus, onTarget)).toMatchObject({ status: "green" });
    expect(range(noStatus, noStatus)).toMatchObject({ status: null });
  });

  it("is pending while any scenario is, saying what the first of them misses", () => {
    const margin = projectMargin(
      project("p", [
        scenario("a"),
        scenario("b", { money: missing(["senior"]) }),
        scenario("c", { money: missing(["data"]) }),
      ]),
      nameOf,
    );

    expect(margin).toEqual(marginOf(missing(["senior"]), nameOf, "fixed"));
  });

  it("keeps a range from the lowest to the highest, with the worst status, whatever the order", () => {
    const status = fc.constantFrom<ScenarioMoney["marginStatus"]>("red", "amber", "green", null);
    const money = fc.record({ cents: fc.integer({ min: -10_000_000, max: 10_000_000 }), status });
    const order: ScenarioMoney["marginStatus"][] = ["red", "amber", "green", null];

    fc.assert(
      fc.property(fc.array(money, { minLength: 2, maxLength: 6 }), (all) => {
        const scenarios = all.map(({ cents, status }, index) =>
          scenario(`s${index}`, {
            money: { ...onTarget, netMarginCents: cents, marginStatus: status },
          }),
        );
        const margin = projectMargin(project("p", scenarios), nameOf);
        const reversed = projectMargin(project("p", [...scenarios].reverse()), nameOf);
        const amounts = all.map(({ cents }) => cents);

        expect(margin).toEqual(reversed);
        expect(margin).toEqual({
          range: { lowCents: Math.min(...amounts), highCents: Math.max(...amounts) },
          status: order.find((each) => all.some((one) => one.status === each)) ?? null,
        });
      }),
    );
  });

  it("is none for a project without scenarios", () => {
    expect(projectMargin(project("p", []), nameOf)).toBeNull();
  });

  it("is no range without rate access", () => {
    const blind = { money: null };

    expect(
      projectMargin(project("p", [scenario("a", blind), scenario("b", blind)]), nameOf),
    ).toBeNull();
  });

  it("is none without rate access", () => {
    expect(projectMargin(project("p", [scenario("a", { money: null })]), nameOf)).toBeNull();
  });
});
