"use client";

import { useTranslations } from "next-intl";

import type { OutsidePeriod } from "@/lib/scenarios/period-flags";

// docs/domain.md, "Planned period": the team flags what falls outside it, never refuses it. Both
// views say it in the same words; the team's notices count it.

/** How far an assignment falls outside the planned period, as a sentence. */
export function useOutsidePeriodDetail() {
  const t = useTranslations("PlannedPeriod");
  return ({ startsBefore, endsAfter }: OutsidePeriod) =>
    t("outsideDetail", {
      side: startsBefore === null ? "after" : endsAfter === null ? "before" : "both",
      before: startsBefore ?? 0,
      after: endsAfter ?? 0,
    });
}
