import {
  isDetermined,
  type MarginStatus,
  type ScenarioResult,
  type Undetermined,
} from "@/lib/costing/calculate-scenario";
import type { Amount, Ledger } from "@/lib/summary/summary";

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

/**
 * A stored line as the rail reads it: what it misses, but not which categories, since a revision
 * names them by id and the rail by name. The rail then says only that it has no figure.
 */
function storedAmount(line: number | Undetermined): Amount {
  if (isDetermined(line)) return line;
  return {
    state: "undetermined",
    missing: {
      categories: [],
      // Read only with categories named, which a stored line cannot do.
      rates: "cost",
      price: line.undetermined.some(({ code }) => code === "missingPrice"),
      period: line.undetermined.some(({ code }) => code === "missingPeriod"),
    },
  };
}

/** A side's net margin in the shape the page's headline has, so both are drawn alike. */
export function sideMargin(
  side: ChoiceSide,
): Pick<Ledger["headline"], "netMarginCents" | "netMarginBasisPoints" | "status"> {
  return {
    netMarginCents: storedAmount(side.netMarginCents),
    // A margin % without revenue does not apply (rule f).
    netMarginBasisPoints:
      side.netMarginBasisPoints === null
        ? { state: "notApplicable", reason: "noRevenue" }
        : storedAmount(side.netMarginBasisPoints),
    status: side.status,
  };
}
