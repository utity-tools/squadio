import { describe, expect, it } from "vitest";

import { costGuideCase } from "@/lib/demo/guide-case";

import { editorScenes, landingScenes } from "./scenes";

// The landing's product panels draw the demo's Plan A and the changes each scene makes to it,
// costed by the engine: none of these figures is typed by hand (docs/domain.md).

describe("landingScenes", () => {
  const scenes = landingScenes();
  const planA = costGuideCase().result;

  it("draws Plan A with the engine's figures", () => {
    expect(scenes.planA).toEqual({
      staff: planA.staffCostCents,
      cloud: 596_667,
      overhead: planA.overheadCents,
      buffer: planA.bufferCents,
      total: planA.totalCostCents,
      revenue: planA.revenueCents,
      margin: planA.netMarginCents,
      marginBasisPoints: planA.netMarginBasisPoints,
      status: planA.marginStatus,
      rate: planA.effectiveRateCents,
    });
  });

  it("adds a junior from the bench under the tech lead, and the margin falls", () => {
    expect(scenes.added).toEqual({
      person: scenes.bench[0]?.people[0],
      role: "Junior developer",
      lead: "Tech lead",
      allocation: 100,
      weeklyHours: 40,
    });
    expect(scenes.withJunior.margin).toBeLessThan(scenes.planA.margin);
    expect(scenes.withJunior.revenue).toBe(scenes.planA.revenue);
  });

  it("ends a week later at the same price, for less margin", () => {
    expect(scenes.week.start).toBe("2027-04-01");
    expect(scenes.week.end).toBe("2027-09-29");
    expect(scenes.week.later).toBe("2027-10-06");
    expect(scenes.week.figures.revenue).toBe(scenes.planA.revenue);
    expect(scenes.week.figures.margin).toBeLessThan(scenes.planA.margin);
  });

  it("compares Plan A with a Plan B that swaps the frontend developer for a junior", () => {
    expect(scenes.planB.total).toBeLessThan(scenes.planA.total);
    expect(scenes.planB.margin).toBeGreaterThan(scenes.planA.margin);
  });

  it("costs each category of Plan A, one seat each", () => {
    const total = scenes.byCategory.reduce((sum, { cost }) => sum + cost, 0);
    expect(total).toBe(planA.staffCostCents);
    expect(scenes.byCategory.map(({ name }) => name)).toEqual([
      "Project Manager",
      "Senior Developer",
      "Frontend Developer",
      "DevOps Engineer",
    ]);
  });

  it("gives the target margin and the settings the ledger names", () => {
    expect(scenes.settings).toEqual({
      overheadBasisPoints: 1500,
      bufferBasisPoints: 1000,
      targetBasisPoints: 2500,
    });
  });

  it("hands the editor only what it draws", () => {
    const editor = editorScenes(scenes);
    expect(Object.keys(editor).sort()).toEqual(["added", "bench", "project", "settings", "team"]);
    expect(editor.added).toEqual({ lead: "Tech lead" });
  });
});
