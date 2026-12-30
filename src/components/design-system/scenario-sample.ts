import type { ChoiceSide } from "@/lib/revisions/choice-side";
import { buildRevision } from "@/lib/revisions/build-revision";
import type { ChosenRevision } from "@/lib/revisions/chosen-revision";
import type { Member } from "@/lib/scenarios/change";
import { type ScenarioBasis, engineInputFor, scenarioView } from "@/lib/scenarios/scenario-view";

import { BASIS, id } from "./team-member";

// The team member's sample with its costs, as someone with rate access gets it: a team of three
// people that can be chosen, and the project's other plan, chosen until then. Synthetic.

const SENIOR = id("c", 1);
const MANAGER = id("c", 2);
const TARGET = 2500;

const seat = (n: number, projectRole: string, person: number, allocation: number): Member => ({
  id: id("a", n),
  projectRole,
  categoryId: person === 3 ? MANAGER : SENIOR,
  personId: id("e", person),
  reportsTo: n === 1 ? null : id("a", 1),
  weeklyHours: 40,
  allocation,
  startDate: "2027-04-05",
  endDate: "2027-04-30",
});

export const TEAM = [
  seat(1, "Project manager", 3, 50),
  seat(2, "Tech lead", 2, 80),
  seat(3, "Backend", 1, 20),
];

/** The basis as the scenario's page loads it, with rate access. */
export function costedBasis({
  project,
  chosen = false,
  otherChosen = null,
  missingRate = false,
  chosenRevision,
}: {
  /** The project's name, in the page's language. */
  project?: string;
  chosen?: boolean;
  otherChosen?: string | null;
  /** Leaves the seniors without a rate: the plan cannot be chosen. */
  missingRate?: boolean;
  chosenRevision?: ChosenRevision;
} = {}): ScenarioBasis {
  const rates = [
    {
      categoryId: SENIOR,
      sellRateCents: 8000,
      cost: { kind: "annual" as const, fullyLoadedCents: 5_794_000 },
    },
    {
      categoryId: MANAGER,
      sellRateCents: 9000,
      cost: { kind: "annual" as const, fullyLoadedCents: 6_600_000 },
    },
  ];
  return {
    ...BASIS,
    project: { ...BASIS.project, name: project ?? BASIS.project.name },
    scenario: { name: "Plan A", chosen, otherChosen },
    chosenRevision,
    engine: {
      rateAccess: true,
      input: {
        scenario: { pricing: { model: "timeAndMaterials" }, assignments: [], extraCosts: [] },
        rates: missingRate ? rates.slice(1) : rates,
        costSettings: {
          overheadBasisPoints: 1500,
          bufferBasisPoints: 1000,
          netAnnualHours: 1550,
          calendarWorkingHours: 1984,
        },
        targetMargin: TARGET,
      },
      smallCategories: [],
      extraCosts: [],
    },
  };
}

/** What a revision of the team holds, made as the app makes one. */
const SNAPSHOT = (() => {
  const basis = costedBasis();
  return buildRevision({
    scenarioName: basis.scenario.name,
    team: scenarioView(basis, TEAM).team,
    input: engineInputFor(basis, TEAM),
    overAllocation: new Map(),
  });
})();

/** The team's stored result, for the history's figures. */
export const RESULT = SNAPSHOT.restricted.result;

/** A revision of the team, as a chosen scenario's page reads it. */
export const revisionOf = (number: number): ChosenRevision => ({
  id: `sample-${number}`,
  number,
  view: { ...SNAPSHOT, targetMarginBasisPoints: TARGET, smallCategories: [] },
});

const PLAN = { id: "sample", name: "Plan A" };

/** The project's other plan, which leaves. */
export const PLAN_B: ChoiceSide = {
  scenario: { id: "plan-b", name: "Plan B" },
  number: 1,
  netMarginCents: 290_000,
  netMarginBasisPoints: 2110,
  status: "amber",
};

/** The plan's revisions as a dialog faces them: the second is the team's own. */
export const PLAN_A = {
  1: {
    scenario: PLAN,
    number: 1,
    netMarginCents: 645_000,
    netMarginBasisPoints: 4110,
    status: "green",
  },
  2: {
    scenario: PLAN,
    number: 2,
    netMarginCents: RESULT.netMarginCents,
    netMarginBasisPoints: RESULT.netMarginBasisPoints,
    status: "green",
  },
  3: {
    scenario: PLAN,
    number: 3,
    netMarginCents: 656_000,
    netMarginBasisPoints: 4150,
    status: "green",
  },
} as const satisfies Record<number, ChoiceSide>;
