import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { ScenarioStateChip } from "@/components/scenario/scenario-state-chip";
import { useSummaryFormat, useWhyNoAmount } from "@/components/summary/summary-format";
import { Chip, type ChipTone } from "@/components/ui/chip";
import type { MarginStatus } from "@/lib/costing/calculate-scenario";
import { type ProjectMargin, type ShownScenario, isRange } from "@/lib/portfolio/portfolio";
import { cn } from "@/lib/utils";

// The pieces of a project's row and a scenario's row (boards 01, 06 and 14): its scenario, its net
// margin and its status, in the summary's words and formats. Restricted pieces take a margin only
// with rate access; the caller leaves their cells out without it (ADR 0005).

const tones: Record<MarginStatus, ChipTone> = { green: "ok", amber: "warn", red: "bad" };

/** The chosen chip, with its check: the brand's, never a status colour (ADR 0014). */
export function ChosenChip() {
  const t = useTranslations("ScenarioHeader");
  return (
    <Chip tone="chosen">
      <CheckIcon aria-hidden />
      {t("chosen")}
    </Chip>
  );
}

/**
 * The scenario that speaks for a project with its state (I-03): the chosen one, the only one as a
 * draft or an alternative, or how many wait unchosen.
 */
export function ShownScenarioName({ shown }: { shown: ShownScenario }) {
  const t = useTranslations("Projects");
  if (shown.state === "unchosen") {
    if (shown.count === 0) return <span className="text-muted-foreground">{t("noScenarios")}</span>;
    return (
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span>{t("scenarios", { count: shown.count })}</span>{" "}
        <Chip tone="draft">{t("undecided")}</Chip>
      </span>
    );
  }
  const { scenario } = shown;
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
      <span className="wrap-anywhere">{scenario.name}</span>{" "}
      <ScenarioStateChip chosen={shown.state === "chosen"} alternative={scenario.alternative} />
    </span>
  );
}

/**
 * The net margin and its percent, the range of unchosen scenarios' margins without one, or
 * «Pendiente» when an input is missing.
 */
export function MarginFigure({ margin }: { margin: ProjectMargin }) {
  const t = useTranslations("Projects");
  const summary = useTranslations("Summary");
  const { euros, percent } = useSummaryFormat();
  if (isRange(margin)) {
    const { lowCents, highCents } = margin.range;
    return (
      <span className={cn(highCents < 0 && "text-status-bad-text")}>
        {lowCents === highCents
          ? euros(lowCents)
          : t("marginRange", { low: euros(lowCents), high: euros(highCents) })}
      </span>
    );
  }
  const { netMarginCents: cents, netMarginBasisPoints: basisPoints } = margin;
  if (typeof cents !== "number") return <Chip tone="pending">{summary("undetermined")}</Chip>;
  return (
    <span className={cn(cents < 0 && "text-status-bad-text")}>
      {t("margin", {
        amount: euros(cents),
        percent: typeof basisPoints === "number" ? percent(basisPoints) : summary("notApplicable"),
      })}
    </span>
  );
}

/** The margin's status chip, or what a pending margin misses, or why there is no status. */
export function MarginState({ margin }: { margin: ProjectMargin }) {
  const summary = useTranslations("Summary");
  const whyNoAmount = useWhyNoAmount();
  if (margin.status) {
    return <Chip tone={tones[margin.status]}>{summary(`headline.status.${margin.status}`)}</Chip>;
  }
  if (isRange(margin)) return null;
  const amount =
    typeof margin.netMarginCents !== "number" ? margin.netMarginCents : margin.netMarginBasisPoints;
  if (typeof amount === "number") return null;
  return <span className="text-small text-muted-foreground">{whyNoAmount(amount)}</span>;
}
