import type { MarginStatus, ScenarioResult } from "@/lib/costing/calculate-scenario";

import { revisionMarginStatus } from "./build-revision";
import type { RestrictedPart } from "./snapshot";

// docs/domain.md, "Choosing a revision", «The two face to face»: before what changed, a choice's
// confirmation shows the revision that leaves and the one that enters, each with its net margin
// and its status. Every figure is money: built only from a revision's restricted part, which the
// database returns only with rate access (ADR 0005).

/** One side of a choice: a revision of a scenario, with its stored net margin, judged today. */
export type ChoiceSide = {
  /** The scenario as it is today: its name may have changed since the revision was made. */
  scenario: { id: string; name: string };
  /** The revision's number within its scenario. */
  number: number;
  netMarginCents: ScenarioResult["netMarginCents"];
  netMarginBasisPoints: ScenarioResult["netMarginBasisPoints"];
  /** Against the organization's current target (rule b); null when the margin is undetermined. */
  status: MarginStatus | null;
};

/** A revision's side, from its stored result: never recalculated. */
export function revisionSide(
  revision: { scenario: ChoiceSide["scenario"]; number: number; restricted: RestrictedPart },
  targetMarginBasisPoints: number,
): ChoiceSide {
  const { netMarginCents, netMarginBasisPoints } = revision.restricted.result;
  return {
    scenario: revision.scenario,
    number: revision.number,
    netMarginCents,
    netMarginBasisPoints,
    status: revisionMarginStatus(revision, targetMarginBasisPoints),
  };
}
