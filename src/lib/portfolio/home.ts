import { riskOf } from "@/lib/lists/projects";

import type { Correction } from "./corrections";
import { type Portfolio, type PortfolioProject, categoryNames, projectMargin } from "./portfolio";

/**
 * Inicio's cards, given the corrections `corrections` found, so the page works them out once.
 * `corrections` is null without rate access: not even a count is shown.
 */
export function homeFigures(portfolio: Portfolio, found: readonly Correction[]) {
  return {
    projects: portfolio.projects.length,
    withChosen: portfolio.projects.filter((project) => project.scenarios.some((s) => s.chosen))
      .length,
    activePeople: portfolio.activePeople,
    corrections: portfolio.rateAccess ? found.length : null,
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
