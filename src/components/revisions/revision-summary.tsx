"use client";

import { ScenarioSummary, type ScenarioSummaryProps } from "@/components/scenario/scenario-summary";

/**
 * A revision's summary rail, as the scenario page's: rendered on the client, where its figures pass
 * their formatters to the count-up, which a server component cannot hand to a client one.
 */
export function RevisionSummary({ scenario }: Pick<ScenarioSummaryProps, "scenario">) {
  // The card's «Resultado» tab names it on screen, so its heading is heard only.
  return <ScenarioSummary scenario={scenario} heading="hidden" />;
}
