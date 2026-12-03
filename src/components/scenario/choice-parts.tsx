"use client";

import { LockIcon, UsersIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { type Side, useRevisionSide } from "@/components/decisions/choice-sides";
import type { ChoiceSide } from "@/lib/revisions/choice-side";

// The pieces of «Elegir escenario» (the design system's D-03) that read no store, so the scenario's
// page and the comparison, which has none, confirm a choice with the same words.

/** What the page asks before choosing: the project's chosen revision, which would leave. */
export type ScenarioPreviewRequest = { scenarioId: string; access?: "none" };
export type ScenarioPreviewAnswer =
  { ok: true; leaving: ChoiceSide | null } | { ok: false; reason: string };

/** The refusals the dialog names; anything else is a choice that failed. */
const REFUSALS = [
  "missing-rate",
  "outside-calendar",
  "limit",
  "signed-out",
  "signed-in",
  "conflict",
  "not-found",
  "unsaved",
] as const;

export type ChoiceRefusal = (typeof REFUSALS)[number] | "failed";

export function choiceRefusalOf(reason: string): ChoiceRefusal {
  // Choosing what is chosen, or unchoosing what is not: the page is behind, as on a conflict.
  if (reason === "no-change") return "conflict";
  return REFUSALS.find((known) => known === reason) ?? "failed";
}

/**
 * The side that leaves, the project's chosen revision, as the preview reads it: none on the
 * project's first choice, its name alone while it is read or when it cannot be.
 */
export function useLeavingSide() {
  const side = useRevisionSide();
  return (otherChosen: string | null, leaving: ScenarioPreviewAnswer | null): Side | null => {
    if (otherChosen === null) return null;
    if (leaving === null) return { name: otherChosen, margin: "loading" };
    if (!leaving.ok) return { name: otherChosen, margin: "failed" };
    return leaving.leaving && side(leaving.leaving);
  };
}

export type ChoiceConsequencesProps = {
  name: string;
  /** How many categories the team uses, whose rates the revision keeps. */
  categories: number;
  /** How many people the team holds, who start counting as busy on the project. */
  people: number;
};

/**
 * What choosing does (board "Elegir escenario"): it points at a revision that keeps the categories'
 * cost and sell rate, the cost settings, price, period and extra costs, locks the team, and makes
 * its people count as busy on the project.
 */
export function ChoiceConsequences({ name, categories, people }: ChoiceConsequencesProps) {
  const t = useTranslations("ScenarioChoice.choose");
  const item = "flex items-start gap-2 text-foreground";
  const icon = "mt-0.5 size-4 shrink-0 text-muted-foreground";

  return (
    <div className="flex flex-col gap-2 text-body text-muted-foreground">
      <p>{t("intro")}</p>
      <ul role="list" className="flex flex-col gap-2">
        <li className={item}>
          <LockIcon aria-hidden className={icon} />
          {t("freezes", { count: categories, name })}
        </li>
        <li className={item}>
          <LockIcon aria-hidden className={icon} />
          {t("locks")}
        </li>
        <li className={item}>
          <UsersIcon aria-hidden className={icon} />
          {t("occupies", { count: people })}
        </li>
      </ul>
    </div>
  );
}
