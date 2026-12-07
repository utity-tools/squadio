import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { InfoTip } from "@/components/ui/info-tip";
import { typographicMinus } from "@/lib/format/typographic-minus";
import type { Amount } from "@/lib/summary/summary";
import { cn } from "@/lib/utils";

// Shared by both summaries, with and without rate access: formats only, never data.

/** The figures' formats: whole euros, percentages to one decimal, hours to two. */
export function useSummaryFormat() {
  const t = useTranslations("Summary");
  const format = useFormatter();
  const currency = (cents: number, fractionDigits: number) =>
    format.number(cents / 100, {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
  return {
    euros: (cents: number) => currency(cents, 0),
    /** A difference in whole euros, signed: «+1.200 €», «−300 €», with the typographic minus. */
    change: (cents: number) =>
      typographicMinus(
        format.number(cents / 100, {
          style: "currency",
          currency: "EUR",
          signDisplay: "exceptZero",
          minimumFractionDigits: 0,
          maximumFractionDigits: 0,
        }),
      ),
    /** Cost per hour and the effective rate, which the engine rounds to cents. */
    cents: (cents: number) => currency(cents, 2),
    rate: (cents: number) => t("rate", { amount: currency(cents, 2) }),
    percent: (basisPoints: number) =>
      format.number(basisPoints / 10_000, { style: "percent", maximumFractionDigits: 1 }),
    hours: (value: number) =>
      t("hours", { hours: format.number(value, { maximumFractionDigits: 2 }) }),
  };
}

/**
 * Why a line has no amount: what an undetermined one misses, or why one does not apply
 * (docs/domain.md, "Partial results"). `ownRate` shortens a category's own line to "Missing the cost",
 * since the category names the line.
 */
export function useWhyNoAmount() {
  const t = useTranslations("Summary");
  const format = useFormatter();
  return (amount: Exclude<Amount, number>, { ownRate = false } = {}) => {
    if (amount.state === "notApplicable") return t(`reasons.${amount.reason}`);
    const { categories, rates, price, period } = amount.missing;
    const rest = whatElse();
    // A missing span is named last, after whatever else the line misses (rule d).
    if (period) return rest === null ? t("missing.period") : t("missing.withPeriod", { rest });
    // The engine never leaves a line undetermined without naming what it misses.
    if (rest === null) throw new Error("An undetermined line misses nothing");
    return rest;

    function whatElse() {
      if (categories.length === 0) return price ? t("missing.price") : null;
      if (ownRate) return t("missing.ownRate");
      const values = { categories: format.list(categories), count: categories.length };
      // Only a fixed price can be missing, and its revenue never misses a rate: the rates are costs.
      if (price) return t("missing.rateAndPrice", values);
      const key = { cost: "rate", sellRate: "sellRate", both: "rateAndSellRate" } as const;
      return t(`missing.${key[rates]}`, values);
    }
  };
}

/** How the margin's status reads as a chip's tone: its word and a dot, never colour alone. */
export const STATUS_TONE = { green: "ok", amber: "warn", red: "bad" } as const;

/** The terms the rail explains in an "i" next to them. */
export type InfoTerm =
  | "revenue"
  | "staffCost"
  | "directCost"
  | "directMargin"
  | "overhead"
  | "buffer"
  | "totalCost"
  | "netMargin"
  | "effectiveRate"
  | "effectiveHours"
  | "fullyLoaded"
  | "costPerHour";

/** The "i" that says what a term of the rail means and how it is worked out. */
export function TermInfo({ term, name }: { term: InfoTerm; name: string }) {
  const t = useTranslations("Summary.info");
  return (
    <InfoTip label={t("label", { term: name })} title={name} formula={t(`terms.${term}.formula`)}>
      {t(`terms.${term}.definition`)}
    </InfoTip>
  );
}

/**
 * A labelled figure of a `dl`, with even digits so it lines up (ADR 0017); `info` explains the
 * term.
 */
export function Figure({
  term,
  info,
  children,
  className,
}: {
  term: string;
  info?: InfoTerm;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      <dt className="text-caption whitespace-nowrap text-muted-foreground">
        {info && <TermInfo term={info} name={term} />}
        {term}
      </dt>
      <dd className="font-semibold whitespace-nowrap tabular-nums">{children}</dd>
    </div>
  );
}
