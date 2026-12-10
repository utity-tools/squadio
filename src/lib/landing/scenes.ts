import {
  GUIDE_PROJECT,
  GUIDE_SEAT,
  type GuideResult,
  costGuideCase,
  costGuideVariant,
  demoCategoryName,
} from "@/lib/demo/guide-case";

// The figures the landing's pictures were rendered with: the demo's Plan A and the changes each
// scene makes to it, costed by the engine (docs/domain.md).

/** A result's lines as a picture shows them, in cents and basis points. */
export type SceneFigures = {
  staff: number;
  cloud: number;
  overhead: number;
  buffer: number;
  total: number;
  revenue: number;
  margin: number;
  marginBasisPoints: number;
  status: GuideResult["marginStatus"];
  rate: number | null;
};

export type LandingScenes = {
  project: { name: string; client: string };
  planA: SceneFigures;
  /** Plan C: Plan A plus a junior at 100 % under the tech lead. */
  withJunior: SceneFigures;
  /** The dates scene: the same team and price, one week longer. */
  week: { start: string; end: string; later: string; figures: SceneFigures };
  /** The compare scene: Plan B swaps the frontend developer for a junior. */
  planB: SceneFigures;
  /** Plan A's hours and cost by category: one seat each, as the share scene lists them. */
  byCategory: { name: string; hours: number; cost: number }[];
};

/** The extra week the dates scene asks for. */
const LATER_END = "2027-10-06";

function figures(result: GuideResult): SceneFigures {
  return {
    staff: result.staffCostCents,
    cloud: result.extraCosts.reduce((sum, { amountCents }) => sum + amountCents, 0),
    overhead: result.overheadCents,
    buffer: result.bufferCents,
    total: result.totalCostCents,
    revenue: result.revenueCents,
    margin: result.netMarginCents,
    marginBasisPoints: result.netMarginBasisPoints,
    status: result.marginStatus,
    rate: result.effectiveRateCents,
  };
}

export function landingScenes(): LandingScenes {
  const { result } = costGuideCase();
  const planA = figures(result);
  const planB = figures(
    costGuideVariant({
      without: ["frontend"],
      extra: [{ category: "junior", allocation: 100, reportsTo: "manager" }],
    }),
  );

  return {
    project: GUIDE_PROJECT,
    planA,
    withJunior: figures(
      costGuideVariant({ extra: [{ category: "junior", allocation: 100, reportsTo: "senior" }] }),
    ),
    week: {
      start: GUIDE_SEAT.startDate,
      end: GUIDE_SEAT.endDate,
      later: LATER_END,
      figures: figures(costGuideVariant({ endDate: LATER_END })),
    },
    planB,
    byCategory: result.staffCostByCategory.map(({ categoryId, effectiveHours, costCents }) => ({
      name: demoCategoryName(categoryId),
      hours: effectiveHours,
      cost: costCents,
    })),
  };
}
