"use client";

import { type CSSProperties, useState } from "react";

import { ComparisonView } from "@/components/comparison/comparison-view";
import { compareScenarios } from "@/lib/comparison/compare";
import {
  PLAN_A,
  PLAN_B,
  PLAN_C,
  type Seat,
  compared,
  planView,
} from "@/lib/comparison/comparison.fixtures";
import type { ChoiceSide } from "@/lib/revisions/choice-side";

import { Doc } from "./doc";
import { Still } from "./still";

// docs/domain.md's own example, with a name for each person. Synthetic, as every sample's data.
const NAMES: Record<string, string> = {
  "pm-1": "Nora Vidal",
  "senior-1": "Marc Oliva",
  "frontend-1": "Inés Prado",
  "junior-1": "Pau Vidal",
  "devops-1": "Leo Sanz",
};

const PLANS = [
  { id: "A", name: "Plan A", seats: PLAN_A },
  { id: "B", name: "Plan B", seats: PLAN_B },
  { id: "C", name: "Plan C", seats: PLAN_C },
] as const satisfies readonly { id: string; name: string; seats: readonly Seat[] }[];
type PlanId = (typeof PLANS)[number]["id"];

/** The project's plans as its page would load them, with one of them chosen at its revision 1. */
const plansWith = (chosen: PlanId) =>
  PLANS.map(({ id, name, seats }) => {
    const isChosen = id === chosen;
    const view = planView(name, seats, {
      chosen: isChosen,
      otherChosen: isChosen ? null : (PLANS.find((plan) => plan.id === chosen)?.name ?? null),
    });
    const team = view.team.map((member) => ({
      ...member,
      person: member.person && {
        ...member.person,
        name: NAMES[member.person.id] ?? member.person.name,
      },
    }));
    return compared(id, { ...view, team }, isChosen ? 1 : null);
  });

/** The chosen plan as the one that leaves. */
function leavingOf(chosen: PlanId): ChoiceSide | null {
  const plan = plansWith(chosen).find(({ id }) => id === chosen);
  if (!plan?.view.rateAccess) return null;
  const { netMarginCents, netMarginBasisPoints, marginStatus } = plan.view.result;
  return {
    scenario: { id: plan.id, name: plan.view.scenario.name },
    number: 1,
    netMarginCents,
    netMarginBasisPoints,
    status: marginStatus,
  };
}

/** The app's own comparison. What is chosen stays in the sample. */
export function CompareScreen() {
  const [chosen, setChosen] = useState<PlanId>("A");
  return (
    <Doc id="compare">
      <Still>
        {/* The heads stay in view under this site's own bar, as under the app's on a phone. */}
        <div
          data-bar=""
          className="group/returning"
          style={{ "--bar-height": "3.5rem" } as CSSProperties}
        >
          <ComparisonView
            comparison={compareScenarios(plansWith(chosen))}
            choice={{
              preview: async () => ({ ok: true, leaving: leavingOf(chosen) }),
              send: async ({ scenarioId }) => {
                setChosen(PLANS.find(({ id }) => id === scenarioId)?.id ?? chosen);
                return { ok: true };
              },
            }}
          />
        </div>
      </Still>
    </Doc>
  );
}
