import type { CategoryOccupancy } from "@/lib/bench/category-occupancy";
import type { MarginStatus, ScenarioResult } from "@/lib/costing/calculate-scenario";
import { type Amount, amountOf } from "@/lib/summary/summary";
import type { PeriodCost } from "@/lib/projects/period-change";
import type { PlannedPeriod } from "@/lib/projects/project-details";

// docs/domain.md, "The organization at a glance": every project of the organization with its
// scenarios, costed as the scenario page costs each one. Money is restricted (ADR 0005): without
// rate access every `money` and `price` is null, and nothing here works one out.

export type PricingModel = "fixed" | "time_and_materials";

/** What the portfolio keeps of a scenario's result. Restricted. */
export type ScenarioMoney = Pick<
  ScenarioResult,
  "netMarginCents" | "netMarginBasisPoints" | "marginStatus" | "warnings"
> & {
  /** Its recurring costs without dates, which follow the planned period (rule d). */
  undatedRecurringCosts: PeriodCost[];
};

export type PortfolioScenario = {
  id: string;
  name: string;
  chosen: boolean;
  /** The revision it points at, only when it is chosen. Open, like the next. */
  revisionId: string | null;
  /** The revision it is an alternative of; null when it is not one, or that one was deleted. */
  derivedFromRevisionId: string | null;
  /**
   * Whether it is an alternative: it records when it was derived, so it still is one once its
   * revision is deleted (docs/domain.md, "The project page").
   */
  alternative: boolean;
  /** Assignments with a person. */
  people: number;
  openRoles: number;
  effectiveHours: number;
  /** Null without rate access. */
  money: ScenarioMoney | null;
};

export type PortfolioProject = {
  id: string;
  name: string;
  client: string;
  pricingModel: PricingModel;
  /** Open to everyone: they hold no money (docs/domain.md, "Planned period"). */
  plannedPeriod: PlannedPeriod | null;
  description: string | null;
  /** The fixed price or the T&M budget cap, null when it has none. Null without rate access. */
  price: { cents: number | null } | null;
  /** In name order. */
  scenarios: PortfolioScenario[];
};

export type Portfolio = {
  rateAccess: boolean;
  /** In name order. */
  projects: PortfolioProject[];
  /** Every category of the organization, in name order. */
  categories: { id: string; name: string }[];
  /** Whether some category has a rate. Restricted: null without rate access. */
  anyCategoryCosted: boolean | null;
  activePeople: number;
  occupancy: CategoryOccupancy[];
};

/**
 * The scenario that speaks for a project (docs/domain.md, "A project's margin"): the chosen one, or
 * the only one when none is chosen. With none chosen and two or more, or none at all, only how many.
 */
export type ShownScenario =
  { state: "chosen" | "only"; scenario: PortfolioScenario } | { state: "unchosen"; count: number };

export function shownScenario({ scenarios }: Pick<PortfolioProject, "scenarios">): ShownScenario {
  const chosen = scenarios.find((scenario) => scenario.chosen);
  if (chosen) return { state: "chosen", scenario: chosen };
  const [only] = scenarios;
  if (only && scenarios.length === 1) return { state: "only", scenario: only };
  return { state: "unchosen", count: scenarios.length };
}

/** A scenario's net margin as the summary's headline gives it: an amount, or what it misses. */
export type Margin = {
  netMarginCents: Amount;
  netMarginBasisPoints: Amount;
  /** The engine's: null when pending, or without revenue unless the margin is negative. */
  status: MarginStatus | null;
};

export function marginOf(
  money: ScenarioMoney,
  nameOf: (id: string) => string,
  pricingModel: PricingModel,
): Margin {
  // In time and materials revenue is hours times sell rate: a margin misses both of a rate.
  const rates = pricingModel === "time_and_materials" ? "both" : "cost";
  return {
    netMarginCents: amountOf(money.netMarginCents, nameOf, rates),
    netMarginBasisPoints:
      money.netMarginBasisPoints === null
        ? { state: "notApplicable", reason: "noRevenue" }
        : amountOf(money.netMarginBasisPoints, nameOf, rates),
    status: money.marginStatus,
  };
}

/**
 * Two or more unchosen scenarios' net margins, from the lowest to the highest, with the worst
 * status. Restricted. It has no percent: each is over its own revenue (rule f).
 */
export type MarginRange = {
  range: { lowCents: number; highCents: number };
  status: MarginStatus | null;
};

/** What a project shows: one scenario's margin, or the range of its unchosen scenarios'. */
export type ProjectMargin = Margin | MarginRange;

export const isRange = (margin: ProjectMargin): margin is MarginRange => "range" in margin;

/** Worst first: a loss, under target, on target, then a margin without status. */
const STATUS_ORDER: (MarginStatus | null)[] = ["red", "amber", "green", null];

/**
 * The project's margin (docs/domain.md, "A project's margin"): its shown scenario's, the range of
 * its unchosen scenarios', or null without scenarios or rate access. A range is pending while any
 * of them is: it is then the first pending one's margin, which says what it misses. The project's
 * scenarios come in name order, as the portfolio keeps them, so the first is the first by name.
 */
export function projectMargin(
  project: Pick<PortfolioProject, "scenarios" | "pricingModel">,
  nameOf: (id: string) => string,
): ProjectMargin | null {
  const shown = shownScenario(project);
  if (shown.state !== "unchosen") {
    return shown.scenario.money && marginOf(shown.scenario.money, nameOf, project.pricingModel);
  }
  const margins: Margin[] = [];
  for (const { money } of project.scenarios) {
    if (!money) return null;
    margins.push(marginOf(money, nameOf, project.pricingModel));
  }
  if (margins.length === 0) return null;
  const amounts: number[] = [];
  for (const margin of margins) {
    if (typeof margin.netMarginCents !== "number") return margin;
    amounts.push(margin.netMarginCents);
  }
  const status = STATUS_ORDER.find((each) => margins.some((margin) => margin.status === each));
  return {
    range: { lowCents: Math.min(...amounts), highCents: Math.max(...amounts) },
    status: status ?? null,
  };
}

/** Names a category id of the portfolio; an unknown id is a bug the database's keys rule out. */
export function categoryNames(portfolio: Pick<Portfolio, "categories">) {
  const names = new Map(portfolio.categories.map((category) => [category.id, category.name]));
  return (id: string) => {
    const name = names.get(id);
    if (name === undefined) throw new Error(`Category ${id} is not in the organization`);
    return name;
  };
}
