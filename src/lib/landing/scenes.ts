import { isDetermined } from "@/lib/costing/calculate-scenario";
import {
  GUIDE_PROJECT,
  GUIDE_SEAT,
  type GuideMember,
  type GuideResult,
  costGuideCase,
  costGuideCaseWithoutRate,
  costGuideVariant,
  demoCategoryName,
  guideBench,
} from "@/lib/demo/guide-case";

// The figures the landing's product panels draw: the demo's Plan A and the changes each scene
// makes to it, costed by the engine on the server and handed to the client as plain numbers.

/** A result's lines as a panel draws them, in cents and basis points. */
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
  team: GuideMember[];
  bench: { category: string; people: string[] }[];
  /** The person the team scene adds from the bench, and the seat it fills. */
  added: { person: string; role: string; lead: string; allocation: number; weeklyHours: number };
  planA: SceneFigures;
  withJunior: SceneFigures;
  /** The dates scene: the same team and price, one week longer. */
  week: { start: string; end: string; later: string; figures: SceneFigures };
  /** The compare scene: Plan B swaps the frontend developer for a junior. */
  planB: SceneFigures;
  /** The plan with the larger net margin, which the compare scene marks as chosen. */
  chosen: "planA" | "planB";
  /** The access scene: Plan A's cost by category, with every rate and without DevOps's. */
  byCategory: { name: string; hours: number; cost: number; costWithoutRate: number | null }[];
  withoutRate: { total: number | null; margin: number | null };
  settings: { overheadBasisPoints: number; bufferBasisPoints: number; targetBasisPoints: number };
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

/** An amount of a partial result, or null where it is pending. */
const amount = <T>(line: T | Parameters<typeof isDetermined>[0]): number | null =>
  isDetermined(line) && typeof line === "number" ? line : null;

export function landingScenes(): LandingScenes {
  const { team, result, settings } = costGuideCase();
  const bench = guideBench([
    ["junior", 2],
    ["devops", 1],
    ["senior", 1],
  ]);
  const person = bench[0]?.people[0];
  if (!person) throw new Error("The demo's bench has no junior");
  const partial = costGuideCaseWithoutRate("devops");
  const planA = figures(result);
  const planB = figures(
    costGuideVariant({
      without: ["frontend"],
      extra: [{ category: "junior", allocation: 100, reportsTo: "manager" }],
    }),
  );

  return {
    project: GUIDE_PROJECT,
    team,
    bench,
    added: {
      person,
      role: "Junior developer",
      lead: "Tech lead",
      allocation: 100,
      weeklyHours: GUIDE_SEAT.weeklyHours,
    },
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
    chosen: planB.margin > planA.margin ? "planB" : "planA",
    byCategory: result.staffCostByCategory.map(({ categoryId, effectiveHours, costCents }) => ({
      name: demoCategoryName(categoryId),
      hours: effectiveHours,
      cost: costCents,
      costWithoutRate: amount(
        partial.staffCostByCategory.find((c) => c.categoryId === categoryId)?.costCents ?? null,
      ),
    })),
    withoutRate: { total: amount(partial.totalCostCents), margin: amount(partial.netMarginCents) },
    settings: {
      overheadBasisPoints: settings.overheadBasisPoints,
      bufferBasisPoints: settings.bufferBasisPoints,
      targetBasisPoints: settings.targetMarginBasisPoints,
    },
  };
}
