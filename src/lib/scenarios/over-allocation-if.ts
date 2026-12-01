import { type OverAllocatedWeek, teamOverAllocation } from "@/lib/load/over-allocation";

import { type Roster, applyChanges } from "./apply-change";
import { type Change, type Member, parseChange } from "./change";
import type { ScenarioBasis } from "./scenario-view";

// docs/domain.md, "Weekly load" (rule c): what the team would flag once a form's change is made,
// so its dialog warns before confirming. A warning, never a block.

type Current = {
  basis: Pick<ScenarioBasis, "project" | "commitments">;
  roster: Roster;
  team: readonly Member[];
};

/**
 * The over-allocated weeks of an assignment's person after `changes`; none for an open role, or
 * when the changes would be refused, which the form says when it is sent.
 */
export function overAllocationIf(
  { basis, roster, team }: Current,
  changes: readonly Change[],
  id: string,
): OverAllocatedWeek[] {
  if (!changes.every((change) => parseChange(change).success)) return [];
  const after = applyChanges(team, roster, changes);
  if (!after.ok) return [];
  const flags = teamOverAllocation({
    projectId: basis.project.id,
    plannedPeriod: basis.project.plannedPeriod,
    team: after.team,
    commitments: basis.commitments,
  });
  return flags.get(id) ?? [];
}
