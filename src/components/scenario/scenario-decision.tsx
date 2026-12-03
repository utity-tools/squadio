"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useStore } from "zustand";

import { DecisionBox } from "@/components/ui/decision-box";
import {
  type ScenarioDecision as Decision,
  decisionStatus,
  scenarioDecision,
} from "@/lib/summary/decision";
import { ledger } from "@/lib/summary/summary";

import { useScenarioStore, useScenarioView } from "./scenario-editor";

/** The box's id: the bar's status and a choice made or undone move the focus there. */
export const SCENARIO_DECISION_ID = "scenario-decision";

/**
 * The names of the team's categories without a rate, which keep a scenario from being chosen
 * (docs/domain.md, "Choosing a scenario", rule k). None on a chosen scenario, or without rate
 * access, which reads no rate.
 */
export function useMissingRates(): string[] {
  const store = useScenarioStore();
  const view = useScenarioView();
  const categories = useStore(store, (state) => state.basis.categories);
  if (!view.rateAccess || view.scenario.chosen) return [];
  const missing = view.result.warnings.flatMap((warning) =>
    warning.code === "missingRate" ? warning.categoryIds : [],
  );
  return categories.filter((category) => missing.includes(category.id)).map(({ name }) => name);
}

export type ScenarioDecisionProps = {
  /** Where a derived alternative came from (docs/domain.md, "Derived alternative"), or nothing. */
  origin?: ReactNode;
  /** «Elegir escenario» or «Quitar la elección», where the page offers choosing. */
  choice?: ReactNode;
  /** «Comparar», with the scenario an alternative came from, while it is one to review. */
  compare?: ReactNode;
};

/**
 * Where the scenario stands, why, and its choice (ADR 0017, 2026-12-03; the design system's D-02
 * and I-08), in its card: the state follows the editor, and is never stored. An alternative's box
 * says where it came from and offers comparing it with that scenario; any other state keeps that
 * line at its foot. Without rate access it reads no money: no margin, no missing rate.
 */
export function ScenarioDecision({ origin, choice, compare }: ScenarioDecisionProps) {
  const t = useTranslations("ScenarioDecision");
  const format = useFormatter();
  const store = useScenarioStore();
  const view = useScenarioView();
  const missingRates = useMissingRates();
  const chosenNumber = useStore(store, (state) => state.basis.chosenRevision?.number ?? null);
  const facts = {
    chosen: view.scenario.chosen,
    alternative: origin != null,
    teamSize: view.team.length,
  };
  const decision = scenarioDecision(
    view.rateAccess
      ? {
          ...facts,
          rateAccess: true,
          missingRate: missingRates.length > 0,
          status: decisionStatus(ledger(view), view.team.length),
        }
      : { ...facts, rateAccess: false },
  );

  const detail = (): ReactNode => {
    switch (decision.kind) {
      case "chosen":
        return t("chosen.detail", { project: view.project.name });
      case "missingRate":
        return t("missingRate.detail", {
          categories: format.list(missingRates, { type: "conjunction" }),
          count: missingRates.length,
        });
      case "alternative":
        return origin;
      case "warnings":
        return decision.status.kind === "missing"
          ? t("warnings.missing", {
              determined: decision.status.determined,
              total: decision.status.total,
            })
          : t(`warnings.${decision.status.kind}`);
      default:
        return t(`${decision.kind}.detail`);
    }
  };

  // Without rate access there is no choice to offer (ADR 0005); comparing reads hours and people
  // then, so an alternative still offers it.
  const compareAction = decision.kind === "alternative" ? compare : null;
  const choiceAction = view.rateAccess ? choice : null;

  return (
    <DecisionBox
      id={SCENARIO_DECISION_ID}
      tone={decision.tone}
      title={titleOf(decision, chosenNumber, t)}
      detail={detail()}
      actions={
        compareAction || choiceAction ? (
          <>
            {compareAction}
            {choiceAction}
          </>
        ) : undefined
      }
    >
      {origin != null && decision.kind !== "alternative" && (
        <div className="border-t px-4 py-3">{origin}</div>
      )}
    </DecisionBox>
  );
}

function titleOf(
  decision: Decision,
  chosenNumber: number | null,
  t: ReturnType<typeof useTranslations<"ScenarioDecision">>,
): string {
  if (decision.kind !== "chosen") return t(`${decision.kind}.title`);
  // A page that shows today's values holds no revision: then the box only says it is chosen.
  return chosenNumber === null
    ? t("chosen.titleOnly")
    : t("chosen.title", { number: chosenNumber });
}
