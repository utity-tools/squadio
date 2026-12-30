import { useTranslations } from "next-intl";

import type { AlternativeOrigin } from "@/db/load-alternative-origin";
import type {
  Portfolio,
  PortfolioProject,
  PortfolioScenario,
  ScenarioMoney,
} from "@/lib/portfolio/portfolio";

// An organization of three projects, as the home and project pages load it. Synthetic, as every
// sample's data: one project with its chosen scenario and an alternative of it, one still to
// decide and one with a cost missing.

const money = (
  euros: number,
  netMarginBasisPoints: number,
  marginStatus: ScenarioMoney["marginStatus"],
): ScenarioMoney => ({
  netMarginCents: euros * 100,
  netMarginBasisPoints,
  marginStatus,
  warnings: [],
  undatedRecurringCosts: [],
});

const undetermined = [{ code: "missingRate" as const, categoryIds: ["junior"] }];
const PENDING: ScenarioMoney = {
  netMarginCents: { undetermined },
  netMarginBasisPoints: { undetermined },
  marginStatus: null,
  warnings: undetermined,
  undatedRecurringCosts: [],
};

const scenario = (
  id: string,
  name: string,
  people: number,
  effectiveHours: number,
  its: ScenarioMoney,
  rest: Partial<PortfolioScenario> = {},
): PortfolioScenario => ({
  id,
  name,
  chosen: false,
  revisionId: null,
  derivedFromRevisionId: null,
  alternative: false,
  people,
  openRoles: 0,
  effectiveHours,
  money: its,
  ...rest,
});

/** The revision the portal's Plan A is chosen at, and its alternative comes from. */
export const CHOSEN_REVISION = { id: "portal-a-2", number: 2 };
const ALTERNATIVE = "portal-a-alternative";

export function usePortfolio(): Portfolio & { portal: PortfolioProject } {
  const t = useTranslations("DesignSystem.samples.portfolio");
  const project = (
    id: "portal" | "cloud" | "booking",
    pricingModel: PortfolioProject["pricingModel"],
    scenarios: PortfolioScenario[],
  ): PortfolioProject => ({
    id,
    name: t(`${id}.name`),
    client: t(`${id}.client`),
    pricingModel,
    plannedPeriod: null,
    description: null,
    price: { cents: 12_000_000 },
    scenarios,
  });
  const portal = project("portal", "fixed", [
    scenario("portal-a", "Plan A", 4, 1860, money(38_000, 3170, "green"), {
      chosen: true,
      revisionId: CHOSEN_REVISION.id,
    }),
    scenario(ALTERNATIVE, t("alternative"), 4, 1837, money(39_200, 3270, "green"), {
      derivedFromRevisionId: CHOSEN_REVISION.id,
      alternative: true,
    }),
    scenario("portal-b", "Plan B", 5, 2065, money(29_400, 2450, "amber")),
  ]);
  return {
    rateAccess: true,
    projects: [
      project("booking", "fixed", [scenario("booking-a", "Plan A", 2, 640, PENDING)]),
      project("cloud", "time_and_materials", [
        scenario("cloud-a", "Plan A", 3, 1420, money(54_000, 2800, "green")),
        scenario("cloud-b", "Plan B", 3, 1390, money(47_500, 2410, "amber")),
      ]),
      portal,
    ],
    portal,
    categories: CATEGORIES,
    anyCategoryCosted: true,
    activePeople: 3,
    occupancy: [84, 112, 40].map((percent, index) => ({ category: CATEGORIES[index]!, percent })),
  };
}

export const CATEGORIES = [
  { id: "senior", name: "Senior Developer" },
  { id: "frontend", name: "Frontend Developer" },
  { id: "junior", name: "Junior Developer" },
];

/** What the project's page reads of the portal's history. */
export const PORTAL_ACTIVITY = {
  running: { ...CHOSEN_REVISION, madeAt: new Date("2026-11-27T08:30:00.000Z") },
  origins: new Map<string, AlternativeOrigin>([
    [
      ALTERNATIVE,
      {
        revision: { ...CHOSEN_REVISION, scenarioId: "portal-a", scenarioName: "Plan A" },
        author: "Marc Oliva",
        derivedAt: new Date("2026-11-28T15:45:00.000Z"),
      },
    ],
  ]),
};
