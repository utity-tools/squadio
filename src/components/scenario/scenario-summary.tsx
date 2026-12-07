import type { LoadedScenario } from "@/lib/scenarios/scenario-view";
import { ledger, teamSummary } from "@/lib/summary/summary";

import { SummaryHours } from "@/components/summary/summary-hours";
import {
  SummaryEmpty,
  SummaryLedger,
  type SummaryLedgerProps,
} from "@/components/summary/summary-ledger";

type Hours = { nominal: number; effective: number };

export type ScenarioSummaryProps = {
  scenario: Pick<LoadedScenario, "team" | "span"> & {
    project: Pick<LoadedScenario["project"], "pricingModel">;
  } & (
      | Pick<
          Extract<LoadedScenario, { rateAccess: true }>,
          "rateAccess" | "result" | "smallCategories" | "settings" | "extraCosts"
        >
      | { rateAccess: false; hours: Hours }
    );
  /** Whether the «Resultado» heading shows, or is heard only (SummaryLedgerProps). */
  heading?: SummaryLedgerProps["heading"];
  /** Where a pending result is completed (SummaryLedgerProps). */
  completeHref?: SummaryLedgerProps["completeHref"];
  /** Whether the ledger's warnings show in the rail, or are listed elsewhere (SummaryLedgerProps). */
  warnings?: SummaryLedgerProps["warnings"];
};

/** The summary rail: the ledger with rate access, team and hours without it (ADR 0005). */
export function ScenarioSummary({
  scenario,
  heading,
  completeHref,
  warnings,
}: ScenarioSummaryProps) {
  const hours = scenario.rateAccess ? scenario.result.hours : scenario.hours;
  const team = teamSummary(scenario.team, hours, scenario.span);
  if (!scenario.rateAccess) return <SummaryHours team={team} />;
  const pricingModel = scenario.project.pricingModel;
  // Without a team the margin waits for it (board "Primer escenario").
  if (scenario.team.length === 0)
    return (
      <SummaryEmpty
        ledger={ledger(scenario)}
        pricingModel={pricingModel}
        heading={heading}
        warnings={warnings}
      />
    );
  return (
    <SummaryLedger
      ledger={ledger(scenario)}
      team={team}
      pricingModel={pricingModel}
      heading={heading}
      completeHref={completeHref}
      warnings={warnings}
    />
  );
}
