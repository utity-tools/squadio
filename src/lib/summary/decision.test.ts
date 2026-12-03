// @vitest-environment node
import { describe, expect, it } from "vitest";

import { decisionStatus, scenarioDecision } from "./decision";
import type { Ledger } from "./summary";

// ADR 0017: the editor's bar says whether the scenario is ready to choose, as GitHub's merge
// status. No team or a missing figure comes first; then the margin's status.

const line = (cents: Ledger["lines"][number]["cents"]) =>
  ({ cents }) as unknown as Ledger["lines"][number];
const ledgerOf = (
  status: Ledger["headline"]["status"],
  lines = [line(100), line(200)],
): Pick<Ledger, "lines" | "headline"> => ({
  lines,
  headline: {
    netMarginCents: 100,
    netMarginBasisPoints: 1000,
    status,
    targetMarginBasisPoints: 2500,
  },
});

describe("decisionStatus", () => {
  it("is ready on target", () => {
    expect(decisionStatus(ledgerOf("green"), 3)).toEqual({ kind: "ready", tone: "ok" });
  });

  it("warns under target and says a loss is bad", () => {
    expect(decisionStatus(ledgerOf("amber"), 3)).toEqual({ kind: "below", tone: "warn" });
    expect(decisionStatus(ledgerOf("red"), 3)).toEqual({ kind: "loss", tone: "bad" });
  });

  it("counts the figures it still misses before any margin", () => {
    const missing = { kind: "undetermined", missing: [] } as unknown as number;
    expect(decisionStatus(ledgerOf("red", [line(100), line(missing), line(missing)]), 3)).toEqual({
      kind: "missing",
      tone: "warn",
      determined: 1,
      total: 3,
    });
  });

  it("says first when there is no team", () => {
    expect(decisionStatus(ledgerOf("green"), 0)).toEqual({ kind: "noTeam", tone: "bad" });
  });

  it("is ready without revenue, where the margin has no status", () => {
    expect(decisionStatus(ledgerOf(null), 2)).toEqual({ kind: "ready", tone: "ok" });
  });
});

// ADR 0017, 2026-12-03: the decision box says where a scenario stands, the first state that holds.
describe("scenarioDecision", () => {
  const ready = { kind: "ready", tone: "ok" } as const;
  const below = { kind: "below", tone: "warn" } as const;
  const base = { chosen: false, alternative: false, teamSize: 3 };
  const priced = { ...base, rateAccess: true, missingRate: false, status: ready } as const;

  it("says a chosen scenario is chosen, whatever else holds", () => {
    expect(scenarioDecision({ ...priced, chosen: true, alternative: true, teamSize: 0 })).toEqual({
      kind: "chosen",
      tone: "chosen",
    });
    expect(scenarioDecision({ ...base, chosen: true, rateAccess: false })).toEqual({
      kind: "chosen",
      tone: "chosen",
    });
  });

  it("calls a team of no one a draft, before a missing rate or an alternative", () => {
    const empty = { kind: "noTeam", tone: "draft" };
    expect(
      scenarioDecision({ ...priced, teamSize: 0, missingRate: true, alternative: true }),
    ).toEqual(empty);
    expect(scenarioDecision({ ...base, teamSize: 0, rateAccess: false })).toEqual(empty);
  });

  it("blocks a team with a category without a rate, before an alternative", () => {
    expect(scenarioDecision({ ...priced, missingRate: true, alternative: true })).toEqual({
      kind: "missingRate",
      tone: "blocked",
    });
  });

  it("says an alternative is one before its margin", () => {
    const alternative = { kind: "alternative", tone: "alternative" };
    expect(scenarioDecision({ ...priced, alternative: true, status: below })).toEqual(alternative);
    expect(scenarioDecision({ ...base, alternative: true, rateAccess: false })).toEqual(
      alternative,
    );
  });

  it("can be chosen with warnings under target, at a loss or with a figure missing", () => {
    const loss = { kind: "loss", tone: "bad" } as const;
    const missing = { kind: "missing", tone: "warn", determined: 1, total: 3 } as const;
    for (const status of [below, loss, missing]) {
      expect(scenarioDecision({ ...priced, status })).toEqual({
        kind: "warnings",
        tone: "attention",
        status,
      });
    }
  });

  it("is ready on target", () => {
    expect(scenarioDecision(priced)).toEqual({ kind: "ready", tone: "ready" });
  });

  it("reads no money without rate access: any other scenario is a draft", () => {
    expect(scenarioDecision({ ...base, rateAccess: false })).toEqual({
      kind: "noRateAccess",
      tone: "draft",
    });
  });
});
