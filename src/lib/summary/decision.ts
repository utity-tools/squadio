import { type Ledger, completeness } from "./summary";

/**
 * Whether a scenario is ready to choose, as GitHub's merge status (ADR 0017): no team, then
 * figures still missing, come first; then the margin, a loss or under target. A margin under
 * target or a loss never blocks choosing (docs/domain.md, "Choosing a scenario"), but says so.
 */
export type DecisionStatus =
  | { kind: "noTeam"; tone: "bad" }
  | { kind: "missing"; tone: "warn"; determined: number; total: number }
  | { kind: "loss"; tone: "bad" }
  | { kind: "below"; tone: "warn" }
  | { kind: "ready"; tone: "ok" };

export function decisionStatus(
  ledger: Pick<Ledger, "lines" | "headline">,
  teamSize: number,
): DecisionStatus {
  if (teamSize === 0) return { kind: "noTeam", tone: "bad" };
  const { determined, total } = completeness(ledger);
  if (determined < total) return { kind: "missing", tone: "warn", determined, total };
  if (ledger.headline.status === "red") return { kind: "loss", tone: "bad" };
  if (ledger.headline.status === "amber") return { kind: "below", tone: "warn" };
  return { kind: "ready", tone: "ok" };
}

/** What every scenario's box reads, with or without rate access: open data (ADR 0005). */
type ScenarioFacts = { chosen: boolean; alternative: boolean; teamSize: number };

/**
 * Where a scenario stands in its card's decision box (ADR 0017, 2026-12-03), the first state that
 * holds: chosen; a team of no one; a category of the team without a rate, which cannot be chosen
 * (docs/domain.md, rule k); a derived alternative; then the margin's status, which never blocks.
 * Without rate access the states that read money do not exist. Derived, never stored.
 */
export type ScenarioDecision =
  | { kind: "chosen"; tone: "chosen" }
  | { kind: "noTeam"; tone: "draft" }
  | { kind: "missingRate"; tone: "blocked" }
  | { kind: "alternative"; tone: "alternative" }
  | {
      kind: "warnings";
      tone: "attention";
      status: Exclude<DecisionStatus, { kind: "ready" | "noTeam" }>;
    }
  | { kind: "ready"; tone: "ready" }
  | { kind: "noRateAccess"; tone: "draft" };

export function scenarioDecision(
  facts: ScenarioFacts &
    ({ rateAccess: false } | { rateAccess: true; missingRate: boolean; status: DecisionStatus }),
): ScenarioDecision {
  if (facts.chosen) return { kind: "chosen", tone: "chosen" };
  if (facts.teamSize === 0) return { kind: "noTeam", tone: "draft" };
  if (facts.rateAccess && facts.missingRate) return { kind: "missingRate", tone: "blocked" };
  if (facts.alternative) return { kind: "alternative", tone: "alternative" };
  if (!facts.rateAccess) return { kind: "noRateAccess", tone: "draft" };
  const { status } = facts;
  // A team of someone is never `noTeam`: only the margin is left to say.
  if (status.kind === "ready" || status.kind === "noTeam") return { kind: "ready", tone: "ready" };
  return { kind: "warnings", tone: "attention", status };
}
