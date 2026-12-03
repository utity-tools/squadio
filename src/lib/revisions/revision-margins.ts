import {
  isDetermined,
  type MarginStatus,
  marginStatusOf,
  type ScenarioResult,
} from "@/lib/costing/calculate-scenario";

import type { RevisionResultLines } from "./snapshot";

// docs/domain.md, "A scenario's revisions, side by side": with rate access, the history shows each
// revision's stored net margin, judged today, and its difference from the revision numbered just
// before it. Every figure is money: built only from restricted parts, which the database returns
// only with rate access (ADR 0005). Never recalculated.

/** A revision's figures in the scenario's history. */
export type RevisionMargin = {
  netMarginCents: ScenarioResult["netMarginCents"];
  netMarginBasisPoints: ScenarioResult["netMarginBasisPoints"];
  /** Against the organization's current target (rule b); null when the margin is undetermined. */
  status: MarginStatus | null;
  /**
   * Its net margin minus the previous revision's, in cents: positive is a better margin. Null for
   * revision 1, or when either net margin is undetermined.
   */
  differenceCents: number | null;
};

/** A revision's stored result, as the history reads it. */
export type StoredResult = { id: string; number: number; result: RevisionResultLines };

/** Each revision's figures, by revision id, in any order. */
export function revisionMargins(
  revisions: readonly StoredResult[],
  targetMarginBasisPoints: number,
): Map<string, RevisionMargin> {
  const byNumber = new Map(revisions.map(({ number, result }) => [number, result]));
  return new Map(
    revisions.map(({ id, number, result }) => {
      const { netMarginCents, netMarginBasisPoints } = result;
      const previous = byNumber.get(number - 1)?.netMarginCents;
      const differenceCents =
        previous !== undefined && isDetermined(previous) && isDetermined(netMarginCents)
          ? netMarginCents - previous
          : null;
      return [
        id,
        {
          netMarginCents,
          netMarginBasisPoints,
          status: marginStatusOf(netMarginCents, netMarginBasisPoints, targetMarginBasisPoints),
          differenceCents,
        },
      ];
    }),
  );
}
