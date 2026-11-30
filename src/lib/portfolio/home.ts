import { riskOf } from "@/lib/lists/projects";

import { type Portfolio, type PortfolioProject, categoryNames, projectMargin } from "./portfolio";

/** The figures in the line under Inicio's title. */
export function homeFigures(portfolio: Portfolio) {
  return {
    projects: portfolio.projects.length,
    withChosen: portfolio.projects.filter((project) => project.scenarios.some((s) => s.chosen))
      .length,
    activePeople: portfolio.activePeople,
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
