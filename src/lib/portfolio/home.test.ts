// @vitest-environment node
import { describe, expect, it } from "vitest";

import { corrections } from "./corrections";
import { homeFigures, riskiestProjects } from "./home";
import type { Portfolio } from "./portfolio";
import { missing, onTarget, overCap, portfolio, project, scenario } from "./portfolio.fixtures";

// Inicio's cards (docs/domain.md, "The organization at a glance").

const figuresOf = (shown: Portfolio) => homeFigures(shown, corrections(shown));

describe("homeFigures", () => {
  it("counts the projects, those with a chosen scenario and the active people", () => {
    const figures = figuresOf(
      portfolio([
        project("a", [scenario("a1", { chosen: true }), scenario("a2")]),
        project("b", [scenario("b1")]),
        project("c", []),
      ]),
    );

    expect(figures).toEqual({ projects: 3, withChosen: 1, activePeople: 15, corrections: 0 });
  });

  it("counts the pending corrections with rate access", () => {
    const figures = figuresOf(
      portfolio([project("a", [scenario("a1", { money: missing(["data"]) })])]),
    );

    expect(figures.corrections).toBe(1);
  });

  it("has no corrections count without rate access, not even 0", () => {
    const figures = figuresOf(portfolio([project("a", [scenario("a1", { money: null })])], false));

    expect(figures.corrections).toBeNull();
  });
});

describe("riskiestProjects", () => {
  const loss = { ...onTarget, netMarginCents: -1, marginStatus: "red" as const };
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
