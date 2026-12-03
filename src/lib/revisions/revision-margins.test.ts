// @vitest-environment node
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { PLAN_A, PLAN_B, RATES } from "@/lib/comparison/comparison.fixtures";

import { buildRevision } from "./build-revision";
import { revisionMargins } from "./revision-margins";
import { planSource } from "./revision.fixtures";
import type { RevisionResultLines } from "./snapshot";

// docs/domain.md, "A scenario's revisions, side by side": each revision's stored net margin, judged
// today, and its difference from the revision numbered just before it.

const resultOf = (...source: Parameters<typeof planSource>) =>
  buildRevision(planSource(...source)).restricted.result;

const planA = resultOf("Plan A", PLAN_A);
const planB = resultOf("Plan B", PLAN_B);
const missingJunior = resultOf("Plan B", PLAN_B, {
  rates: RATES.filter((rate) => rate.categoryId !== "junior"),
});

const line = (id: string, number: number, result: RevisionResultLines) => ({ id, number, result });

describe("revisionMargins", () => {
  it("gives revision 1 its stored net margin and status, and no difference", () => {
    expect(revisionMargins([line("r1", 1, planA)], 2500)).toEqual(
      new Map([
        [
          "r1",
          {
            netMarginCents: planA.netMarginCents,
            netMarginBasisPoints: planA.netMarginBasisPoints,
            status: "green",
            differenceCents: null,
          },
        ],
      ]),
    );
  });

  it("gives each later revision its net margin minus the previous one's, newest first or not", () => {
    const margins = revisionMargins([line("r2", 2, planB), line("r1", 1, planA)], 2500);
    expect(margins.get("r2")?.differenceCents).toBe(
      (planB.netMarginCents as number) - (planA.netMarginCents as number),
    );
    expect(margins.get("r1")?.differenceCents).toBeNull();
  });

  it("judges the status against today's target without moving the figures", () => {
    const margins = revisionMargins([line("r1", 1, planA)], 3500);
    expect(margins.get("r1")).toMatchObject({
      netMarginCents: planA.netMarginCents,
      status: "amber",
    });
  });

  it("gives no difference to or after an undetermined net margin, and no status to it", () => {
    const margins = revisionMargins(
      [line("r3", 3, planA), line("r2", 2, missingJunior), line("r1", 1, planA)],
      2500,
    );
    expect(margins.get("r2")).toEqual({
      netMarginCents: missingJunior.netMarginCents,
      netMarginBasisPoints: missingJunior.netMarginBasisPoints,
      status: null,
      differenceCents: null,
    });
    expect(margins.get("r3")?.differenceCents).toBeNull();
  });

  it("gives no difference when the previous revision is not in the list", () => {
    expect(revisionMargins([line("r2", 2, planB)], 2500).get("r2")?.differenceCents).toBeNull();
  });

  it("adds the differences up to the last margin minus the first", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: -10_000_000, max: 10_000_000 }), {
          minLength: 1,
          maxLength: 12,
        }),
        (netMargins) => {
          const lines = netMargins.map((cents, index) =>
            line(`r${index + 1}`, index + 1, { ...planA, netMarginCents: cents }),
          );
          const margins = revisionMargins(lines.toReversed(), 2500);
          const sum = lines.reduce(
            (total, { id }) => total + (margins.get(id)?.differenceCents ?? 0),
            0,
          );
          expect(sum).toBe(netMargins.at(-1)! - netMargins[0]!);
        },
      ),
    );
  });
});
