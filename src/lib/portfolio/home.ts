import type { CategoryOccupancy } from "@/lib/bench/category-occupancy";
import { riskOf } from "@/lib/lists/projects";

import { inboxOf } from "./inbox";
import { type Portfolio, type PortfolioProject, categoryNames, projectMargin } from "./portfolio";

/** What Inicio opens with (docs/domain.md, "Inicio at a glance"): counts, never a sum of money. */
export type HomeFigures = {
  /** Projects without a choice, and alternatives waiting for review. */
  deciding: number;
  /** Null without rate access. */
  money: {
    /** Corrections and warnings together. */
    fixing: number;
    /** Projects whose margin is under target or a loss; a range counts by its worst. */
    underTarget: number;
  } | null;
  projects: number;
  withChosen: number;
  activePeople: number;
  /** The category with the highest occupancy today; null while nobody is active. */
  busiest: CategoryOccupancy | null;
};

export function homeFigures(portfolio: Portfolio): HomeFigures {
  const { undecided, alternatives, money } = inboxOf(portfolio);
  const nameOf = categoryNames(portfolio);
  const isUnderTarget = (project: PortfolioProject) => {
    const status = projectMargin(project, nameOf)?.status;
    return status === "amber" || status === "red";
  };
  return {
    deciding: undecided.length + alternatives.length,
    money: money && {
      fixing: money.fixes.length + money.warnings.length,
      underTarget: portfolio.projects.filter(isUnderTarget).length,
    },
    projects: portfolio.projects.length,
    withChosen: portfolio.projects.filter((project) => project.scenarios.some((s) => s.chosen))
      .length,
    activePeople: portfolio.activePeople,
    busiest: portfolio.occupancy.reduce<CategoryOccupancy | null>(
      (busiest, each) => (busiest && busiest.percent >= each.percent ? busiest : each),
      null,
    ),
  };
}

/** The `count` projects at most risk, as the projects list orders them; ties by name. */
export function riskiestProjects(portfolio: Portfolio, count: number): PortfolioProject[] {
  const nameOf = categoryNames(portfolio);
  return portfolio.projects
    .map((project) => ({ project, risk: riskOf(projectMargin(project, nameOf)) }))
    .sort((a, b) => a.risk - b.risk)
    .slice(0, count)
    .map(({ project }) => project);
}
