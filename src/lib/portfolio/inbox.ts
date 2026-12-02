import { type Correction, corrections } from "./corrections";
import {
  type Margin,
  type Portfolio,
  type PortfolioProject,
  type PortfolioScenario,
  marginOf,
} from "./portfolio";

// docs/domain.md, "What needs the reader": what Inicio gathers for someone to settle.

/** An alternative waiting for review, with the chosen scenario it proposes to replace. */
export type WaitingAlternative = {
  project: PortfolioProject;
  scenario: PortfolioScenario;
  chosen: PortfolioScenario;
};

export type Inbox = {
  /** To decide, for everyone: the projects without a chosen scenario, in name order. */
  undecided: PortfolioProject[];
  /** To decide too: the alternatives of the revision chosen today, by project and name. */
  alternatives: WaitingAlternative[];
  /** To fix, and the warnings. Null without rate access. */
  money: { fixes: Correction[]; warnings: Correction[] } | null;
};

function waitingIn(project: PortfolioProject): WaitingAlternative[] {
  const chosen = project.scenarios.find((scenario) => scenario.chosen);
  if (!chosen?.revisionId) return [];
  return project.scenarios
    .filter((scenario) => !scenario.chosen && scenario.derivedFromRevisionId === chosen.revisionId)
    .map((scenario) => ({ project, scenario, chosen }));
}

export function inboxOf(portfolio: Portfolio): Inbox {
  const found = corrections(portfolio);
  const isWarning = ({ kind }: Correction) => kind === "budgetCapExceeded";
  return {
    undecided: portfolio.projects.filter(
      (project) => !project.scenarios.some((scenario) => scenario.chosen),
    ),
    alternatives: portfolio.projects.flatMap(waitingIn),
    money: portfolio.rateAccess
      ? {
          fixes: found.filter((correction) => !isWarning(correction)),
          warnings: found.filter(isWarning),
        }
      : null,
  };
}

/**
 * What an alternative puts at stake (docs/domain.md, "What needs the reader"): its net margin, and
 * how much more (or less, negative) it is than its chosen scenario's while both are known. Both
 * are margins of one project. Null without rate access.
 */
export function alternativeStake(
  { project, scenario, chosen }: WaitingAlternative,
  nameOf: (id: string) => string,
): { margin: Margin; differenceCents: number | null } | null {
  if (!scenario.money || !chosen.money) return null;
  const margin = marginOf(scenario.money, nameOf, project.pricingModel);
  const ours = scenario.money.netMarginCents;
  const theirs = chosen.money.netMarginCents;
  return {
    margin,
    differenceCents: typeof ours === "number" && typeof theirs === "number" ? ours - theirs : null,
  };
}
