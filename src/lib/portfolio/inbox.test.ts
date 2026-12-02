// @vitest-environment node
import { describe, expect, it } from "vitest";

import { alternativeStake, inboxOf } from "./inbox";
import type { ScenarioMoney } from "./portfolio";
import { missing, onTarget, overCap, portfolio, project, scenario } from "./portfolio.fixtures";

// What needs the reader (docs/domain.md): to decide, to fix and warnings.

const alternative = (id: string, of: string | null) => scenario(id, { derivedFromRevisionId: of });

describe("inboxOf", () => {
  it("leaves to decide the projects without a chosen scenario, one without scenarios too", () => {
    const { undecided } = inboxOf(
      portfolio([
        project("a", [scenario("a1", { chosen: true })]),
        project("b", [scenario("b1"), scenario("b2")]),
        project("c", []),
      ]),
    );

    expect(undecided.map(({ id }) => id)).toEqual(["b", "c"]);
  });

  it("lists an alternative of the revision chosen today, with its project and the chosen one", () => {
    const { alternatives } = inboxOf(
      portfolio([
        project("a", [scenario("plan", { chosen: true }), alternative("other", "plan-revision")]),
      ]),
    );

    expect(
      alternatives.map((found) => [found.project.id, found.scenario.id, found.chosen.id]),
    ).toEqual([["a", "other", "plan"]]);
  });

  it("leaves out the alternative of another revision, and of a deleted one", () => {
    const { alternatives } = inboxOf(
      portfolio([
        project("a", [
          scenario("plan", { chosen: true }),
          alternative("older", "an-older-revision"),
          alternative("orphan", null),
        ]),
      ]),
    );

    expect(alternatives).toEqual([]);
  });

  it("leaves out an alternative once its project has nothing chosen: the project waits instead", () => {
    const found = inboxOf(
      portfolio([project("a", [scenario("plan"), alternative("other", "plan-revision")])]),
    );

    expect(found.alternatives).toEqual([]);
    expect(found.undecided).toHaveLength(1);
  });

  it("leaves out an alternative once it is the chosen one", () => {
    const { alternatives } = inboxOf(
      portfolio([
        project("a", [
          scenario("plan"),
          scenario("other", { chosen: true, derivedFromRevisionId: "plan-revision" }),
        ]),
      ]),
    );

    expect(alternatives).toEqual([]);
  });

  it("never matches a draft that is no alternative with a chosen scenario without a revision", () => {
    const broken = { ...scenario("plan", { chosen: true }), revisionId: null };

    expect(inboxOf(portfolio([project("a", [broken, scenario("draft")])])).alternatives).toEqual(
      [],
    );
  });

  it("splits the corrections: what to fix, and the exceeded caps as warnings", () => {
    const found = inboxOf(
      portfolio([
        project(
          "a",
          [scenario("a1", { money: missing(["data"]) }), scenario("a2", { money: overCap })],
          { pricingModel: "time_and_materials" },
        ),
      ]),
    );

    expect(found.money?.fixes.map(({ kind }) => kind)).toEqual(["missingCost", "missingSellRate"]);
    expect(found.money?.warnings.map(({ kind }) => kind)).toEqual(["budgetCapExceeded"]);
  });

  it("has no money groups without rate access, and the same decisions", () => {
    const found = inboxOf(portfolio([project("a", [scenario("a1", { money: null })])], false));

    expect(found.money).toBeNull();
    expect(found.undecided).toHaveLength(1);
  });
});

describe("alternativeStake", () => {
  const nameOf = (id: string) => id;
  const waiting = (alternativeMoney: ScenarioMoney | null, chosenMoney: ScenarioMoney | null) => {
    const chosen = scenario("plan", { chosen: true, money: chosenMoney });
    const other = scenario("other", {
      derivedFromRevisionId: "plan-revision",
      money: alternativeMoney,
    });
    return { project: project("a", [chosen, other]), scenario: other, chosen };
  };

  it("gives the alternative's margin and how much more it is than the chosen one's", () => {
    const stake = alternativeStake(
      waiting(
        { ...onTarget, netMarginCents: 3_920_000 },
        { ...onTarget, netMarginCents: 3_800_000 },
      ),
      nameOf,
    );

    expect(stake?.margin.netMarginCents).toBe(3_920_000);
    expect(stake?.differenceCents).toBe(120_000);
  });

  it("gives no difference while either margin is pending", () => {
    expect(
      alternativeStake(waiting(onTarget, missing(["data"])), nameOf)?.differenceCents,
    ).toBeNull();
    expect(
      alternativeStake(waiting(missing(["data"]), onTarget), nameOf)?.differenceCents,
    ).toBeNull();
  });

  it("is nothing without rate access", () => {
    expect(alternativeStake(waiting(null, null), nameOf)).toBeNull();
  });
});
