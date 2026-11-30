import type { Portfolio } from "./portfolio";

// docs/domain.md, "First steps": from an empty organization to its first chosen scenario. Worked
// out of what Inicio reads, never stored.

export type FirstStep = { key: "categories" | "people" | "project" | "choose"; done: boolean };

export function firstSteps(portfolio: Portfolio): FirstStep[] {
  return [
    { key: "categories", done: portfolio.anyCategoryCosted === true },
    { key: "people", done: portfolio.activePeople > 0 },
    { key: "project", done: portfolio.projects.length > 0 },
    {
      key: "choose",
      done: portfolio.projects.some(({ scenarios }) => scenarios.some(({ chosen }) => chosen)),
    },
  ];
}

/** Where the last step leads: the only project, or null for the projects list. */
export function chooseTarget({ projects }: Pick<Portfolio, "projects">) {
  const [only] = projects;
  return only && projects.length === 1 ? { projectId: only.id } : null;
}
