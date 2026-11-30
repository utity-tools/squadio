// @vitest-environment node
import { describe, expect, it } from "vitest";

import { chooseTarget, firstSteps } from "./first-steps";
import { portfolio, project, scenario } from "./portfolio.fixtures";

// docs/domain.md, "First steps".

const empty = { ...portfolio([]), categories: [], anyCategoryCosted: false, activePeople: 0 };
const doneIn = (shown: Parameters<typeof firstSteps>[0]) =>
  firstSteps(shown)
    .filter((step) => step.done)
    .map((step) => step.key);

describe("firstSteps", () => {
  it("has four steps in order, none done in an empty organization", () => {
    expect(firstSteps(empty)).toEqual([
      { key: "categories", done: false },
      { key: "people", done: false },
      { key: "project", done: false },
      { key: "choose", done: false },
    ]);
  });

  it("needs a category with a rate, not just a category", () => {
    const categories = [{ id: "data", name: "Data Engineer" }];

    expect(doneIn({ ...empty, categories })).toEqual([]);
    expect(doneIn({ ...empty, categories, anyCategoryCosted: true })).toEqual(["categories"]);
  });

  it("counts an active person, a project and a chosen scenario", () => {
    expect(doneIn({ ...empty, activePeople: 1 })).toEqual(["people"]);
    expect(doneIn({ ...empty, projects: [project("a", [scenario("a1")])] })).toEqual(["project"]);
    expect(
      doneIn({ ...empty, projects: [project("a", [scenario("a1", { chosen: true })])] }),
    ).toEqual(["project", "choose"]);
  });

  it("opens a step again once it is undone", () => {
    const chosen = project("a", [scenario("a1", { chosen: true })]);

    expect(doneIn(portfolio([chosen]))).toHaveLength(4);
    expect(doneIn(portfolio([project("a", [scenario("a1")])]))).toHaveLength(3);
  });
});

describe("chooseTarget", () => {
  it("is the only project", () => {
    expect(chooseTarget(portfolio([project("a", [])]))).toEqual({ projectId: "a" });
  });

  it("is the list with several projects, or none", () => {
    expect(chooseTarget(portfolio([project("a", []), project("b", [])]))).toBeNull();
    expect(chooseTarget(portfolio([]))).toBeNull();
  });
});
