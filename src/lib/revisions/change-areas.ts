import type { Change } from "./change-check";

// docs/domain.md, "Choosing a revision", and ADR 0017: the change check by area, as the merge box
// lists it.

/** The areas a change belongs to, in the order the merge box lists them. */
export const CHANGE_AREAS = ["team", "rates", "load", "extraCosts", "conditions", "rules"] as const;

export type ChangeArea = (typeof CHANGE_AREAS)[number];

/** Each kind's area: a new kind of change fails to compile here until it has one. */
const AREA_OF = {
  team: "team",
  rate: "rates",
  load: "load",
  extraCosts: "extraCosts",
  pricingModel: "conditions",
  price: "conditions",
  plannedPeriod: "conditions",
  overhead: "conditions",
  buffer: "conditions",
  availability: "conditions",
  rulesVersion: "rules",
} as const satisfies Record<Change["kind"], ChangeArea>;

/** Every area, in order, with what changed in it: nothing when it is as it was. */
export function changesByArea(
  changes: readonly Change[],
): { area: ChangeArea; changes: Change[] }[] {
  return CHANGE_AREAS.map((area) => ({
    area,
    changes: changes.filter(({ kind }) => AREA_OF[kind] === area),
  }));
}
