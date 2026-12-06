"use client";

import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { STATUS_TONE, useSummaryFormat, useWhyNoAmount } from "@/components/summary/summary-format";
import { Chip } from "@/components/ui/chip";
import { type ChoiceSide, sideMargin } from "@/lib/revisions/choice-side";
import type { Amount, Ledger } from "@/lib/summary/summary";
import { cn } from "@/lib/utils";

// docs/domain.md, «The two face to face», and the design system's D-03: what a choice swaps is
// never a paragraph, always the one that leaves and the one that enters, each with its net margin
// and status. Every figure is money: a side is drawn only with rate access (ADR 0005).

/** A side's net margin as the rail shows it: the page's headline, or a revision's, converted. */
export type SideMargin = Pick<
  Ledger["headline"],
  "netMarginCents" | "netMarginBasisPoints" | "status"
>;

/** One side of the swap: its name, and its margin, or why it is not there yet. */
export type Side = { name: string; margin: SideMargin | "loading" | "failed" };

function SideCard({ side, entering, label }: { side: Side; entering: boolean; label?: string }) {
  const t = useTranslations("Decisions");
  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col gap-1 rounded-lg border p-4",
        entering ? "border-brand-solid" : "bg-subtle",
      )}
    >
      <p className={cn("text-caption", entering ? "text-brand-text" : "text-muted-foreground")}>
        {label ?? t(entering ? "entering" : "leaving")}
      </p>
      <p className="text-body font-semibold wrap-anywhere">{side.name}</p>
      {/* Heard when the margin arrives, after the side was drawn without it. */}
      <div aria-live="polite" className="flex flex-col gap-1">
        {side.margin === "loading" || side.margin === "failed" ? (
          <p className="text-small text-muted-foreground">{t(side.margin)}</p>
        ) : (
          <Margin margin={side.margin} />
        )}
      </div>
    </div>
  );
}

/** The net margin as the rail says it: amount and % together, or why there is no figure. */
function Margin({ margin }: { margin: SideMargin }) {
  const t = useTranslations("Summary");
  const { euros, percent } = useSummaryFormat();
  const whyNoAmount = useWhyNoAmount();
  const cents = margin.netMarginCents;
  const basisPoints = margin.netMarginBasisPoints;

  return (
    <>
      {typeof cents !== "number" ? (
        // The reason is words, not a figure: the text face, as in the rail.
        <p className="flex flex-col text-body font-semibold text-status-warn-text">
          <span>{t(cents.state)}</span>
          {explained(cents) && (
            <span className="text-caption font-normal text-muted-foreground">
              {whyNoAmount(cents)}
            </span>
          )}
        </p>
      ) : (
        // A figure and its % never wrap apart.
        <p className="text-title font-semibold whitespace-nowrap tabular-nums">
          {typeof basisPoints === "number"
            ? t("amountWithPercent", { amount: euros(cents), percent: percent(basisPoints) })
            : t("amountPercentNotApplicable", { amount: euros(cents) })}
        </p>
      )}
      {margin.status && (
        <span>
          <Chip tone={STATUS_TONE[margin.status]}>{t(`headline.status.${margin.status}`)}</Chip>
        </span>
      )}
    </>
  );
}

/**
 * The swap: the side that leaves, an arrow, and the side that enters, which is stronger. With no
 * side leaving, the first choice of the project, only the one that enters. `labels` say what each
 * side is when it is not a choice: a revision to save says «Última» and «Ahora» (D-05).
 */
export function Swap({
  leaving,
  entering,
  labels,
}: {
  leaving: Side | null;
  entering: Side;
  labels?: { leaving: string; entering: string };
}) {
  return (
    <div className="flex items-center gap-2 max-sm:flex-col max-sm:items-stretch">
      {leaving && (
        <>
          <SideCard side={leaving} entering={false} label={labels?.leaving} />
          <ArrowRightIcon
            aria-hidden="true"
            className="size-4 shrink-0 self-center text-muted-foreground max-sm:rotate-90"
          />
        </>
      )}
      <SideCard side={entering} entering label={labels?.entering} />
    </div>
  );
}

/**
 * Whether the rail can say why there is no figure. A revision stores the categories it missed by
 * id, not by name, so a side that misses only a rate says no more than that it has no figure.
 */
function explained(amount: Exclude<Amount, number>): boolean {
  if (amount.state === "notApplicable") return true;
  const { categories, price, period } = amount.missing;
  return categories.length > 0 || price || period;
}

/** A revision's side, named as the domain says: its scenario's name today and its number. */
export function useRevisionSide() {
  const t = useTranslations("Decisions");
  return (side: ChoiceSide): Side => ({
    name: t("revision", { scenario: side.scenario.name, number: side.number }),
    margin: sideMargin(side),
  });
}
