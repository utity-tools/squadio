// @vitest-environment node
import { describe, expect, it } from "vitest";

import { homeFigures, riskiestProjects } from "./home";
import { missing, onTarget, overCap, portfolio, project, scenario } from "./portfolio.fixtures";

// Inicio's line of figures and its projects (docs/domain.md, "The organization at a glance").

const loss = { ...onTarget, netMarginCents: -1, marginStatus: "red" as const };

describe("homeFigures", () => {
  it("counts the projects, those with a chosen scenario and the active people", () => {
    const figures = homeFigures(
      portfolio([
        project("a", [scenario("a1", { chosen: true }), scenario("a2")]),
        project("b", [scenario("b1")]),
        project("c", []),
      ]),
    );

    expect(figures).toMatchObject({ projects: 3, withChosen: 1, activePeople: 15 });
  });

  it("counts what is left to decide: projects without a choice and waiting alternatives", () => {
    const chosen = scenario("a1", { chosen: true });
    const waiting = { ...scenario("a2"), derivedFromRevisionId: chosen.revisionId };
    const figures = homeFigures(
      portfolio([project("a", [chosen, waiting]), project("b", [scenario("b1")])]),
    );

    expect(figures.deciding).toBe(2);
  });

  it("counts the corrections and the warnings together", () => {
    const figures = homeFigures(
      portfolio([
        project("a", [scenario("a1", { money: missing([], { price: true }) })]),
        project("b", [scenario("b1", { money: overCap })]),
      ]),
    );

    expect(figures.money?.fixing).toBe(2);
  });

  it("counts as under target a loss and a range by its worst, not a pending margin nor none", () => {
    const figures = homeFigures(
      portfolio([
        project("fine", [scenario("f1")]),
        project("loss", [scenario("l1", { money: loss })]),
        project("range", [scenario("r1"), scenario("r2", { money: overCap })]),
        project("pending", [scenario("p1", { money: missing(["data"]) })]),
        project("none", []),
      ]),
    );

    expect(figures.money?.underTarget).toBe(2);
  });

  it("gives the busiest category, the first by name when several share it", () => {
    const category = (id: string, percent: number) => ({ category: { id, name: id }, percent });
    const shown = { ...portfolio([]), occupancy: [category("a", 40), category("b", 115)] };

    expect(homeFigures(shown).busiest).toEqual(category("b", 115));
    expect(
      homeFigures({ ...shown, occupancy: [category("a", 60), category("b", 60)] }).busiest,
    ).toEqual(category("a", 60));
    expect(homeFigures({ ...shown, occupancy: [] }).busiest).toBeNull();
  });

  it("has no restricted figure without rate access", () => {
    const figures = homeFigures(
      portfolio([project("a", [scenario("a1", { money: null })])], false),
    );

    expect(figures.money).toBeNull();
    expect(figures.deciding).toBe(1);
  });
});

describe("riskiestProjects", () => {
  const only = (id: string, money: typeof onTarget) => project(id, [scenario(`${id}1`, { money })]);

  it("puts a loss first, then under target, pending, without a margin and on target", () => {
    const shown = riskiestProjects(
      portfolio([
        only("fine", onTarget),
        project("none", []),
        only("pending", missing(["data"])),
        only("amber", overCap),
        only("loss", loss),
      ]),
      5,
    );

    expect(shown.map(({ id }) => id)).toEqual(["loss", "amber", "pending", "none", "fine"]);
  });

  it("keeps the name order among equals, and shows as many as asked", () => {
    const shown = riskiestProjects(
      portfolio([only("a", onTarget), only("b", onTarget), only("c", loss)]),
      2,
    );

    expect(shown.map(({ id }) => id)).toEqual(["c", "a"]);
  });

  it("keeps the name order without rate access, so the order says nothing of margins", () => {
    const shown = riskiestProjects(
      portfolio([project("a", []), project("b", [scenario("b1", { money: null })])], false),
      5,
    );

    expect(shown.map(({ id }) => id)).toEqual(["a", "b"]);
  });
});
