import type { PlannedPeriod } from "@/lib/projects/project-details";
import type { SummaryWarning } from "@/lib/summary/summary";

import { outsidePeriod, uncoveredPeriod } from "./period-flags";

// The editor's team notices (design system, E-09): what the team should know, in one list over
// it, one notice per problem, ordered by severity. Red blocks (a missing cost: the scenario cannot
// be chosen, rule k), amber warns (money left pending, over-allocation, the planned period), grey
// informs (the team is locked). Each notice says where its remedy points; the page decides who
// may use it.

export type NoticeTone = "bad" | "warn" | "plain";

export type TeamNotice =
  | { kind: "missingRate"; tone: "bad"; categories: string[]; sellRates: boolean }
  | { kind: "missingPrice"; tone: "warn" }
  | { kind: "missingPeriod"; tone: "warn" }
  | { kind: "budgetCapExceeded"; tone: "warn"; revenueCents: number; budgetCapCents: number }
  /** Each person once, in the team's order; the distinct weeks over 100 % among them all. */
  | { kind: "overAllocation"; tone: "warn"; people: string[]; weeks: number; first: string }
  | { kind: "outsidePeriod"; tone: "warn"; count: number; first: string }
  /** `first`: the assignment that bounds the uncovered side, the start's if both. */
  | {
      kind: "uncoveredPeriod";
      tone: "warn";
      startsLate: number | null;
      endsEarly: number | null;
      first: string;
    }
  | { kind: "locked"; tone: "plain"; reason: "revision" | "viewer" };

export type TeamNoticesInput = {
  team: readonly {
    id: string;
    person: { id: string; name: string } | null;
    startDate: string;
    endDate: string;
  }[];
  plannedPeriod: PlannedPeriod | null;
  /** The over-allocated weeks by assignment id (rule c): open to everyone. */
  overAllocated: ReadonlyMap<string, readonly { start: string }[]>;
  /** The ledger's warnings: none without rate access (ADR 0005). */
  warnings: readonly SummaryWarning[];
  locked: "revision" | "viewer" | null;
};

const RANK: Record<NoticeTone, number> = { bad: 0, warn: 1, plain: 2 };

/** The team's notices, heaviest first; within a tone, money, then people, then the period. */
export function teamNotices({
  team,
  plannedPeriod,
  overAllocated,
  warnings,
  locked,
}: TeamNoticesInput): TeamNotice[] {
  const notices: TeamNotice[] = [];

  for (const code of ["missingRate", "missingPrice", "missingPeriod", "budgetCapExceeded"]) {
    const warning = warnings.find((candidate) => candidate.code === code);
    if (warning) notices.push(fromWarning(warning));
  }

  const over = team.filter(({ id, person }) => person && overAllocated.get(id)?.length);
  const firstOver = over[0];
  if (firstOver) {
    // Each person once, by id: two people may share a name.
    const names = new Map(over.flatMap(({ person }) => (person ? [[person.id, person.name]] : [])));
    const people = [...names.values()];
    const weeks = new Set(
      over.flatMap(({ id }) => (overAllocated.get(id) ?? []).map((w) => w.start)),
    );
    notices.push({
      kind: "overAllocation",
      tone: "warn",
      people,
      weeks: weeks.size,
      first: firstOver.id,
    });
  }

  const outside = team.filter((assignment) => outsidePeriod(assignment, plannedPeriod));
  const firstOutside = outside[0];
  if (firstOutside)
    notices.push({
      kind: "outsidePeriod",
      tone: "warn",
      count: outside.length,
      first: firstOutside.id,
    });

  const uncovered = uncoveredPeriod(team, plannedPeriod);
  const bound = uncovered && boundingAssignment(team, uncovered.startsLate !== null);
  if (uncovered && bound)
    notices.push({ kind: "uncoveredPeriod", tone: "warn", ...uncovered, first: bound.id });

  if (locked) notices.push({ kind: "locked", tone: "plain", reason: locked });

  // Stable: within a tone the order above holds.
  return notices.sort((a, b) => RANK[a.tone] - RANK[b.tone]);
}

function fromWarning(warning: SummaryWarning): TeamNotice {
  switch (warning.code) {
    case "missingRate":
      return {
        kind: "missingRate",
        tone: "bad",
        categories: warning.categories,
        sellRates: warning.sellRates,
      };
    case "missingPrice":
      return { kind: "missingPrice", tone: "warn" };
    case "missingPeriod":
      return { kind: "missingPeriod", tone: "warn" };
    case "budgetCapExceeded":
      return {
        kind: "budgetCapExceeded",
        tone: "warn",
        revenueCents: warning.revenueCents,
        budgetCapCents: warning.budgetCapCents,
      };
  }
}

/** The team's first start, or its last end: the first such assignment in the team's order. */
function boundingAssignment<T extends { startDate: string; endDate: string }>(
  team: readonly T[],
  start: boolean,
): T | undefined {
  return team.reduce<T | undefined>((best, assignment) => {
    if (!best) return assignment;
    return start
      ? assignment.startDate < best.startDate
        ? assignment
        : best
      : assignment.endDate > best.endDate
        ? assignment
        : best;
  }, undefined);
}
