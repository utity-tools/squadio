import { ChevronRightIcon, TriangleAlertIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Fragment, useId } from "react";

import { Chip } from "@/components/ui/chip";
import { Link } from "@/i18n/navigation";
import type { OpenScenario } from "@/lib/scenarios/scenario-view";
import {
  type Amount,
  type CategoryLine,
  type Ledger,
  type LedgerLine,
  type MarginBar,
  type SummaryWarning,
  type TeamSummary,
  completeness,
  marginBar,
} from "@/lib/summary/summary";
import { cn } from "@/lib/utils";

import { CountUp } from "./count-up";
import {
  Figure,
  type InfoTerm,
  STATUS_TONE,
  TermInfo,
  useSummaryFormat,
  useWhyNoAmount,
} from "./summary-format";

export type SummaryLedgerProps = {
  ledger: Ledger;
  /** For the team's figure, which everyone sees (canvas brief, "Open roles"). */
  team: Pick<TeamSummary, "people" | "openRoles">;
  /** Names how revenue is made, next to its line. */
  pricingModel: PricingModel;
  /**
   * Whether the «Resultado» heading shows. `"hidden"` keeps it for screen readers only, where
   * something else names the rail on screen, as the scenario card's tab does.
   */
  heading?: "visible" | "hidden";
  /**
   * Where a pending result is completed, the project's costs and price, offered in the bar's place
   * (E-03). None where the page offers no editing, as a viewer's.
   */
  completeHref?: string;
  /**
   * Where the warnings show: in the rail, as on a revision's page, or `"elsewhere"`, as in the
   * editor, which lists them with the team's notices (E-09).
   */
  warnings?: "rail" | "elsewhere";
};

type PricingModel = OpenScenario["project"]["pricingModel"];

type Status = NonNullable<Ledger["headline"]["status"]>;

/**
 * The summary rail with rate access, read top to bottom like a statement (ADR 0014, board
 * "Escenario"): how complete the result is, warnings, the net margin with its status and bar, the
 * key figures, and the profit and loss, with its breakdown and staff cost by category folded. Whole
 * euros are formatting only: the cents stay in the data (canvas brief, "4. Summary").
 */
export function SummaryLedger({
  ledger,
  team,
  pricingModel,
  heading = "visible",
  completeHref,
  warnings = "rail",
}: SummaryLedgerProps) {
  const t = useTranslations("Summary");
  const { hours, rate } = useSummaryFormat();
  const { figures } = ledger;

  return (
    <div className="flex flex-col gap-6">
      <h2 className={headingClass(heading)}>{t("title")}</h2>
      {warnings === "rail" && ledger.warnings.length > 0 && (
        <SummaryWarnings warnings={ledger.warnings} />
      )}

      <SummaryHeadline ledger={ledger} completeHref={completeHref} />

      {/* Side by side where the three fit, as in a wide panel; else one under the other. */}
      <section aria-label={t("figures.title")} className="@container">
        <dl className="grid divide-y rounded-lg border @md:grid-cols-3 @md:divide-x @md:divide-y-0">
          <Figure term={t("figures.effectiveRate")} info="effectiveRate" className={CELL}>
            <Value amount={figures.effectiveRateCents} format={rate} counts />
          </Figure>
          <Figure term={t("figures.effectiveHours")} info="effectiveHours" className={CELL}>
            <CountUp value={figures.effectiveHours} format={hours} />
          </Figure>
          <Figure term={t("figures.team")} className={CELL}>
            {t("figures.teamValue", { people: team.people, openRoles: team.openRoles })}
          </Figure>
        </dl>
      </section>

      <Statement lines={ledger.lines} pricingModel={pricingModel} categories={ledger.categories} />
    </div>
  );
}

/**
 * The rail of a scenario without a team (board "Primer escenario"): the margin waits for the team,
 * and a fixed price already shows its revenue, or what it misses. A statement of zeros would say
 * nothing, so there is none. An undated recurring cost without a span warns, saying how to give
 * it one.
 */
export function SummaryEmpty({
  ledger,
  pricingModel,
  heading = "visible",
  warnings = "rail",
}: Omit<SummaryLedgerProps, "team">) {
  const t = useTranslations("Summary");
  const { euros } = useSummaryFormat();
  const revenue = ledger.lines.find((line) => line.key === "revenue");
  const period = ledger.warnings.filter((warning) => warning.code === "missingPeriod");

  return (
    <div className="flex flex-col gap-4">
      <h2 className={headingClass(heading)}>{t("title")}</h2>
      {/* An undated recurring cost without a span says what gives it one (rule d); the note below
          already says what the price and the team leave pending. */}
      {warnings === "rail" && period.length > 0 && <SummaryWarnings warnings={period} />}
      <section
        aria-label={t("headline.netMargin")}
        className="flex flex-col gap-1.5 rounded-xl border bg-muted px-4 py-4"
      >
        <p className="text-small whitespace-nowrap text-muted-foreground">
          <TermInfo term="netMargin" name={t("headline.netMargin")} />
          {t("headline.netMargin")}
        </p>
        <p className="text-body text-muted-foreground">{t("empty.margin")}</p>
      </section>
      {pricingModel === "fixed" && revenue && (
        <table className="w-full text-body">
          <tbody>
            <tr>
              <th scope="row" className="py-2 pe-3 text-start align-baseline font-normal">
                <span className="whitespace-nowrap">
                  <TermInfo term="revenue" name={t("lines.revenue")} />
                  {t("lines.revenue")}
                </span>{" "}
                <span className="inline-block text-caption whitespace-nowrap text-muted-foreground">
                  <span aria-hidden>· </span>
                  {t("lines.revenueHint.fixed")}
                </span>
              </th>
              <td className="py-2 text-end align-baseline whitespace-nowrap tabular-nums">
                <Value amount={revenue.cents} format={euros} />
              </td>
            </tr>
          </tbody>
        </table>
      )}
      <p className="text-caption text-muted-foreground">
        {t(
          pricingModel === "fixed" && typeof revenue?.cents !== "number"
            ? "empty.note.noPrice"
            : `empty.note.${pricingModel}`,
        )}
      </p>
    </div>
  );
}

/** A key figure's cell, in the bordered row of three. */
const CELL = "min-w-0 px-4 py-3";

/** The rail's «Resultado» heading: on screen, or heard only. */
const headingClass = (heading: NonNullable<SummaryLedgerProps["heading"]>) =>
  heading === "hidden" ? "sr-only" : "text-heading font-semibold";

/**
 * The net margin as one figure, its status, and the bar against the target at its foot (E-03).
 * Pending, «Pendiente» takes the figure's place, a chip counts the lines determined, and the bar's
 * place says what is missing and where to complete it. Its height holds, whatever it says.
 */
export function SummaryHeadline({
  ledger,
  completeHref,
  name,
}: {
  ledger: Ledger;
  completeHref?: string;
  /** The region's name, when a page holds more than one, as the design system's. */
  name?: string;
}) {
  const t = useTranslations("Summary");
  const { euros, percent } = useSummaryFormat();
  const whyNoAmount = useWhyNoAmount();
  const { headline } = ledger;
  const cents = headline.netMarginCents;
  const basisPoints = headline.netMarginBasisPoints;
  const bar = marginBar(ledger);
  const { determined, total } = completeness(ledger);

  return (
    // The page's live region says the new margin (ScenarioAnnouncer), never the count.
    <section
      aria-label={name ?? t("headline.netMargin")}
      className="@container flex min-h-48 flex-col gap-3 rounded-lg border bg-card p-4"
    >
      <p className="text-small whitespace-nowrap text-muted-foreground">
        <TermInfo term="netMargin" name={t("headline.netMargin")} />
        {t("headline.netMargin")}
      </p>
      <div className="flex flex-col items-start gap-1">
        {/* The amount and its % never split across lines. */}
        <p
          data-part="figure"
          className="text-title/tight font-semibold whitespace-nowrap tabular-nums @[18rem]:text-page/tight"
        >
          {typeof cents === "number" ? (
            <>
              <CountUp value={cents} format={euros} />
              {typeof basisPoints === "number" && (
                <>
                  {" · "}
                  <CountUp value={basisPoints} format={percent} />
                </>
              )}
            </>
          ) : (
            t(cents.state)
          )}
        </p>
        {typeof cents !== "number" ? (
          <Chip tone="pending">{t("completeness.partial", { determined, total })}</Chip>
        ) : (
          headline.status && (
            <Chip tone={STATUS_TONE[headline.status]}>
              {t(`headline.status.${headline.status}`)}
            </Chip>
          )
        )}
        {typeof basisPoints === "object" && basisPoints.state === "notApplicable" && (
          <p className="text-body text-muted-foreground">
            {t("headline.percentNotApplicable", { reason: t("reasons.noRevenue") })}
          </p>
        )}
      </div>
      <div className="mt-auto">
        {typeof cents !== "number" ? (
          <div className="flex flex-col items-start gap-1 text-small">
            <p className="text-status-warn-text">{whyNoAmount(cents)}</p>
            {completeHref && (
              <Link
                href={completeHref}
                className="inline-flex items-center underline underline-offset-4 pointer-coarse:min-h-11"
              >
                {t("headline.complete")}
              </Link>
            )}
          </div>
        ) : (
          bar && <MarginBarView bar={bar} status={headline.status} />
        )}
      </div>
    </section>
  );
}

/** A share of revenue as a CSS width, never below nothing or past the whole bar. */
const share = (basisPoints: number) => `${Math.min(Math.max(basisPoints, 0), 10_000) / 100}%`;

/**
 * Revenue split into total cost and net margin, with the target marked. The bar is for the eye;
 * its legend says the same in words.
 */
function MarginBarView({ bar, status }: { bar: MarginBar; status: Status | null }) {
  const t = useTranslations("Summary.bar");
  const { percent } = useSummaryFormat();

  return (
    <div className="flex flex-col gap-1.5">
      <div aria-hidden className="relative flex h-2.5 rounded-sm bg-muted">
        <div
          data-part="cost"
          className="rounded-s-sm bg-muted-foreground last:rounded-e-sm"
          style={{ width: share(bar.costBasisPoints) }}
        />
        {bar.marginBasisPoints > 0 && (
          <div
            data-part="margin"
            className={cn("rounded-e-sm", status === "amber" ? "bg-status-warn" : "bg-status-ok")}
            style={{ width: share(bar.marginBasisPoints) }}
          />
        )}
        {/* A target below nothing has no place on revenue: the legend still says it. */}
        {bar.targetBasisPoints >= 0 && (
          <div
            data-part="target"
            className="absolute -top-1 h-4.5 w-0.5 bg-foreground"
            style={{ left: share(10_000 - bar.targetBasisPoints) }}
          />
        )}
      </div>
      {/* Two parts: the figure above says the margin's %. */}
      <p
        data-part="legend"
        className="flex flex-wrap justify-between gap-x-2 text-caption text-muted-foreground tabular-nums"
      >
        <span className="whitespace-nowrap">
          {t("cost", { percent: percent(bar.costBasisPoints) })}
        </span>
        <span className="whitespace-nowrap">
          {t("target", { percent: percent(bar.targetBasisPoints) })}
        </span>
      </p>
    </div>
  );
}

/**
 * A line's amount, or why it has none: "Pending" and what it misses, never 0 € (rules k and
 * l), or "Not applicable" and why (docs/domain.md, "Partial results"). `counts` animates a figure
 * between amounts; a line that gains or loses its amount swaps at once.
 */
function Value({
  amount,
  format,
  counts = false,
  ownRate = false,
}: {
  amount: Amount;
  format: (value: number) => string;
  counts?: boolean;
  ownRate?: boolean;
}) {
  const t = useTranslations("Summary");
  const whyNoAmount = useWhyNoAmount();
  if (typeof amount === "number")
    return counts ? <CountUp value={amount} format={format} /> : format(amount);

  return (
    // The reason wraps in the narrow rail; the space keeps the two apart for every screen reader.
    <span className="inline-flex flex-col font-sans whitespace-normal">
      <span className="font-semibold text-status-warn-text">{t(amount.state)} </span>
      <span className="text-caption font-normal text-muted-foreground">
        {whyNoAmount(amount, { ownRate })}
      </span>
    </span>
  );
}

/** A fold's summary: a chevron that turns on open, in muted 13 px. */
const foldSummary =
  "flex min-h-8 pointer-coarse:min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-md text-small text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden";
const chevron =
  "size-4 transition-transform duration-(--duration-fast) motion-reduce:transition-none";

/** The lines that show at a glance: revenue opens the statement, these two close it. */
const CLOSING: readonly LedgerLine["key"][] = ["totalCost", "netMargin"];

/**
 * The profit and loss, as a statement, light at a glance: revenue, total cost and the net margin
 * show; the lines between them, how the cost is made, fold under «Ver desglose» with staff cost
 * by category. Subtotals say so, and the net margin closes it. The fold starts closed, even on a
 * partial result, and is not remembered.
 */
function Statement({
  lines,
  pricingModel,
  categories,
}: {
  lines: LedgerLine[];
  pricingModel: PricingModel;
  categories: CategoryLine[];
}) {
  const t = useTranslations("Summary.lines");
  const id = useId();
  const opening = lines.filter((line) => line.key === "revenue");
  const closing = lines.filter((line) => CLOSING.includes(line.key));
  const folded = lines.filter((line) => line.key !== "revenue" && !CLOSING.includes(line.key));
  const rows = (some: LedgerLine[]) =>
    some.map((line) => (
      <ResultLine
        key={line.key === "extraCost" ? line.id : line.key}
        line={line}
        pricingModel={pricingModel}
      />
    ));

  return (
    // Open at first, folded on request, and not remembered (E-03).
    <details open className="group/statement">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-sm pb-3 text-body font-semibold pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon aria-hidden className={cn(chevron, "group-open/statement:rotate-90")} />
        <span id={id}>{t("title")}</span>
      </summary>
      {/* Ruled above and below, not boxed: the narrowest rail, 280 px, keeps every amount. */}
      <section aria-labelledby={id} className="border-y">
        <table aria-labelledby={id} className="w-full text-body">
          <tbody>{rows(opening)}</tbody>
        </table>
        {folded.length > 0 && (
          <details className="group/breakdown">
            <summary className={foldSummary}>
              <ChevronRightIcon
                aria-hidden
                className={cn(chevron, "group-open/breakdown:rotate-90")}
              />
              {t("breakdown", { count: folded.length })}
            </summary>
            <div className="mb-2 flex flex-col gap-3 border-s ps-3">
              <table className="w-full text-small">
                <caption className="sr-only">{t("breakdownCaption")}</caption>
                <tbody>{rows(folded)}</tbody>
              </table>
              {/* Staff cost by category is part of the detail: it folds with it. */}
              {categories.length > 0 && <CategoryTable categories={categories} />}
            </div>
          </details>
        )}
        <table aria-label={t("closing")} className="w-full text-body">
          <tbody>{rows(closing)}</tbody>
        </table>
      </section>
    </details>
  );
}

const SUBTOTALS: readonly LedgerLine["key"][] = ["directCost", "totalCost"];

function ResultLine({ line, pricingModel }: { line: LedgerLine; pricingModel: PricingModel }) {
  const t = useTranslations("Summary.lines");
  const { euros, percent, hours } = useSummaryFormat();

  const name = line.key === "extraCost" ? (line.label ?? t(`extraCost.${line.kind}`)) : t(line.key);
  // What the name leaves out: how revenue is made, the hours, the extra cost's kind, the rate, a
  // margin's %. The % sits here, not by its amount, so neither figure ever splits across lines.
  const hint = (() => {
    switch (line.key) {
      case "revenue":
        return t(`revenueHint.${pricingModel}`);
      case "staffCost":
        return hours(line.effectiveHours);
      case "extraCost":
        return line.label === null ? null : t(`extraCostHint.${line.kind}`);
      case "overhead":
      case "buffer":
        return percent(line.basisPoints);
      case "directMargin":
      case "netMargin":
        // A pending margin has no %; one without revenue has none that means anything, and the
        // headline says why.
        if (typeof line.cents !== "number") return null;
        return typeof line.basisPoints === "number"
          ? percent(line.basisPoints)
          : t("marginHint.percentNotApplicable");
      default:
        return null;
    }
  })();
  const subtotal = SUBTOTALS.includes(line.key);
  // The row's name leaves out the "i": a screen reader says it with every cell of the row.
  const tagId = useId();
  const nameId = useId();
  const hintId = useId();

  return (
    <tr
      className={cn(
        subtotal && "border-t font-semibold",
        line.key === "netMargin" && "border-t bg-muted text-heading font-semibold [&>*]:px-2",
        line.key === "directMargin" && "text-muted-foreground",
      )}
    >
      {/* Under a finger a row is as tall as its "i" needs, so one never covers the next. */}
      <th
        scope="row"
        aria-labelledby={[subtotal && tagId, nameId, hint && hintId].filter(Boolean).join(" ")}
        className="py-2 pe-3 text-start align-baseline font-[inherit] pointer-coarse:py-3.25"
      >
        {/*
          The name never breaks: its "i" and its words stay on one line. A subtotal's tag sits on
          a line of its own, so the narrowest rail, 280 px, still fits every amount.
        */}
        <span className="whitespace-nowrap">
          {subtotal && (
            <span
              id={tagId}
              className="block text-caption font-semibold text-muted-foreground uppercase"
            >
              {t("subtotal")}
            </span>
          )}
          {subtotal && " "}
          {line.key !== "extraCost" && <TermInfo term={line.key satisfies InfoTerm} name={name} />}
          <span id={nameId}>{name}</span>
        </span>
        {hint && " "}
        {hint && (
          <span
            id={hintId}
            className="inline-block text-caption font-normal whitespace-nowrap text-muted-foreground"
          >
            <span aria-hidden>· </span>
            {hint}
          </span>
        )}
      </th>
      {/* A figure never splits across lines. A subtotal's amount sits by its name, under the tag. */}
      <td
        className={cn(
          "py-2 text-end whitespace-nowrap tabular-nums pointer-coarse:py-3.25",
          subtotal ? "align-bottom" : "align-baseline",
        )}
      >
        <Value amount={line.cents} format={euros} />
      </td>
    </tr>
  );
}

/**
 * Staff cost by category, folded under its count: a table with the hours, cost per hour and cost
 * of each, and rule j's warning under the name of a small category.
 */
function CategoryTable({ categories }: { categories: CategoryLine[] }) {
  const t = useTranslations("Summary.categories");
  const { euros, cents, hours } = useSummaryFormat();
  // Figures a size below the names, and headers that may break, so the narrowest rail fits them.
  const figure = "py-2 ps-1 text-end align-top text-caption whitespace-nowrap tabular-nums";

  return (
    <details className="group/categories">
      <summary className={foldSummary}>
        <ChevronRightIcon aria-hidden className={cn(chevron, "group-open/categories:rotate-90")} />
        {t("summary", { count: categories.length })}
      </summary>
      <table className="mt-2 w-full text-small">
        <caption className="sr-only">{t("title")}</caption>
        <thead className="text-caption text-muted-foreground">
          <tr>
            <th scope="col" className="pb-1 text-start font-medium wrap-anywhere">
              {t("category")}
            </th>
            <th scope="col" className="pb-1 text-end font-medium wrap-anywhere">
              {t("effectiveHours")}
            </th>
            <th scope="col" className="pb-1 text-end font-medium wrap-anywhere">
              {t("costPerHour")}
            </th>
            <th scope="col" className="pb-1 text-end font-medium wrap-anywhere">
              {t("cost")}
            </th>
          </tr>
        </thead>
        <tbody>
          {categories.map((line) => (
            <Fragment key={line.categoryId}>
              <tr className="border-t">
                <th scope="row" className="py-2 text-start align-top font-normal">
                  {line.name}
                </th>
                <td className={figure}>{hours(line.effectiveHours)}</td>
                {typeof line.costCents === "number" && typeof line.costPerHourCents === "number" ? (
                  <>
                    <td className={figure}>{cents(line.costPerHourCents)}</td>
                    <td className={figure}>{euros(line.costCents)}</td>
                  </>
                ) : (
                  // Without its rate the category has neither: one cell says so for both.
                  <td colSpan={2} className={figure}>
                    <Value amount={line.costCents} format={euros} ownRate />
                  </td>
                )}
              </tr>
              {/* Rule j's warning has a row of its own, so it is not read as a header. */}
              {line.activePeople !== null && (
                <tr>
                  <td colSpan={4} className="pb-2 text-caption">
                    <span className="flex gap-1">
                      <TriangleAlertIcon aria-hidden className="size-4 shrink-0 text-status-warn" />
                      {t("small")}
                    </span>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** One pattern for every warning: icon, short title, one line (canvas brief, "States"). */
function SummaryWarnings({ warnings }: { warnings: SummaryWarning[] }) {
  const t = useTranslations("Summary.warnings");
  const format = useFormatter();
  const { euros } = useSummaryFormat();

  // In time and materials a category without a rate leaves revenue pending too: its sell rate.
  const key = (warning: SummaryWarning) =>
    warning.code === "missingRate" && warning.sellRates ? "missingRateAndSellRate" : warning.code;
  const description = (warning: SummaryWarning) => {
    switch (warning.code) {
      case "missingRate":
        return t(`${key(warning)}.description`, {
          categories: format.list(warning.categories),
          count: warning.categories.length,
        });
      case "missingPrice":
        return t("missingPrice.description");
      case "missingPeriod":
        return t("missingPeriod.description");
      case "budgetCapExceeded":
        return t("budgetCapExceeded.description", {
          revenue: euros(warning.revenueCents),
          cap: euros(warning.budgetCapCents),
        });
    }
  };

  return (
    <ul className="flex flex-col gap-3">
      {warnings.map((warning) => (
        <li
          key={warning.code}
          className="flex gap-3 rounded-lg border border-dashed border-status-warn tint-warn p-3"
        >
          <TriangleAlertIcon aria-hidden className="size-5 shrink-0 text-status-warn" />
          <div className="flex flex-col gap-1">
            <h3 className="text-body font-semibold text-status-warn-text">
              {t(`${key(warning)}.title`)}
            </h3>
            <p className="text-body">{description(warning)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
