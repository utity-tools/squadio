import { MinusIcon, PencilIcon, PlusIcon, TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Fragment, type ReactNode, useId } from "react";

import { ChosenChip } from "@/components/projects/margin";
import { STATUS_TONE, useWhyNoAmount } from "@/components/summary/summary-format";
import { Chip } from "@/components/ui/chip";
import { typographicMinus } from "@/lib/format/typographic-minus";
import type {
  Cell,
  Change,
  Comparison,
  ComparisonColumn,
  Figure,
  MoneyLineKey,
  MoneyRow,
  PersonChange,
} from "@/lib/comparison/compare";
import {
  type HeadColumn,
  type LeadKey,
  cellChanges,
  headline,
  openRoleCategories,
  whatChanges,
} from "@/lib/comparison/reading";
import { cn } from "@/lib/utils";

import { ColumnActions, type ColumnChoose } from "./column-actions";
import { ChoiceAnnouncer, type ColumnChoiceActions, ColumnChoiceScope } from "./column-choice";
import { columnHeadId } from "./column-head";
import { CORNER, type Count, HEADS, NAME, ROW, TABLE, cellClass } from "./comparison-grid";
import { FacedColumn } from "./faced-column";
import { FoldRow, LineFold } from "./line-fold";

// docs/domain.md, "Comparing scenarios" and "What it shows first"; the design system's s-01. One
// table: each scenario's head leads with its figure and stays in view, then the lines that change,
// by group. It is laid out by its own width (ADR 0020, comparison-grid.ts). Money only with rate access.

type Kind = "money" | "rate" | "hours" | "count";

/** A count and its noun, or an allocation and its %: never split across lines. */
const nowrap = (chunks: ReactNode) => <span className="whitespace-nowrap">{chunks}</span>;

/**
 * Facts of one figure, as an amount and its %: side by side, and the next one whole on a line of its
 * own where they do not fit. No piece ever splits. What separates them is heard, not seen, since a
 * dot would hang at a line's edge.
 */
function Pieces({ children }: { children: (ReactNode | null)[] }) {
  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      {children
        .filter((piece) => piece !== null)
        .map((piece, index) => (
          <Fragment key={index}>
            {index > 0 && <span className="sr-only"> · </span>}
            <span className="whitespace-nowrap">{piece}</span>
          </Fragment>
        ))}
    </span>
  );
}

/** The comparison's formats: euros to the cent, since differences are exact. */
function useComparisonFormat() {
  const format = useFormatter();
  const t = useTranslations("Comparison");
  const summary = useTranslations("Summary");
  const number = (value: number, kind: Kind, sign: boolean) => {
    const signDisplay = sign ? ("exceptZero" as const) : ("auto" as const);
    // A difference writes its minus as the typographic one; a figure keeps Intl's.
    const signed = (text: string) => (sign ? typographicMinus(text) : text);
    if (kind === "count") return signed(format.number(value, { signDisplay }));
    if (kind === "hours") {
      return summary("hours", {
        hours: signed(format.number(value, { maximumFractionDigits: 2, signDisplay })),
      });
    }
    const euros = signed(
      format.number(value / 100, {
        style: "currency",
        currency: "EUR",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        signDisplay,
      }),
    );
    return kind === "rate" ? summary("rate", { amount: euros }) : euros;
  };
  const points = (basisPoints: number) =>
    t("points", {
      value: typographicMinus(
        format.number(basisPoints / 100, {
          maximumFractionDigits: 2,
          signDisplay: "exceptZero",
        }),
      ),
    });
  return {
    number,
    percent: (basisPoints: number) =>
      format.number(basisPoints / 10_000, { style: "percent", maximumFractionDigits: 2 }),
    /** A difference's pieces, signed; null at 0, when its % does not move either. */
    change: (change: Extract<Change, { state: "change" }>, kind: Kind, margin?: Change | null) => {
      const movedPoints = margin?.state === "change" && margin.value !== 0;
      if (change.value === 0 && !movedPoints) return null;
      const amount = number(change.value, kind, true);
      return margin?.state === "change" ? [amount, points(margin.value)] : [amount];
    },
  };
}

/** That a figure is pending or not applicable, without why. */
function NoFigure({ state }: { state: "undetermined" | "notApplicable" }) {
  const summary = useTranslations("Summary");
  return <Chip tone={state === "undetermined" ? "pending" : "na"}>{summary(state)}</Chip>;
}

/** A figure, or why it has none: «not on this team», pending with what it misses, not applicable. */
function FigureValue({ figure, kind }: { figure: Figure; kind: Kind }) {
  const t = useTranslations("Comparison");
  const why = useWhyNoAmount();
  const { number } = useComparisonFormat();
  if (typeof figure === "number") return <>{nowrap(number(figure, kind, false))}</>;
  if (figure.state === "absent") {
    return <span className="text-muted-foreground">{t("absent")}</span>;
  }
  return (
    <span className="inline-flex flex-col items-start gap-0.5 font-normal">
      <NoFigure state={figure.state} />
      <span className="text-caption text-muted-foreground">{why(figure)}</span>
    </span>
  );
}

/** A figure with a margin's % next to it, when it has one. */
function FigureText({ cell, kind, percent }: { cell: Cell; kind: Kind; percent?: Cell }) {
  const t = useTranslations("Comparison");
  const format = useComparisonFormat();
  if (percent === undefined || typeof cell.figure !== "number") {
    return <FigureValue figure={cell.figure} kind={kind} />;
  }
  const amount = format.number(cell.figure, kind, false);
  return (
    <Pieces>
      {[
        amount,
        typeof percent.figure === "number"
          ? format.percent(percent.figure)
          : t("percentNotApplicable"),
      ]}
    </Pieces>
  );
}

/** A difference from the baseline: «no change» at 0, signed otherwise, or which column lacks it. */
function ChangeValue({
  change,
  kind,
  column,
  points,
}: {
  change: Change;
  kind: Kind;
  column: string;
  /** A margin's %'s difference, in basis points, next to its amount's. */
  points?: Change;
}) {
  const t = useTranslations("Comparison");
  const format = useComparisonFormat();
  if (change.state === "missing") {
    return <>{t(`missingIn.${change.in}`, { name: column })}</>;
  }
  const pieces = format.change(change, kind, points);
  return pieces ? <Pieces>{pieces}</Pieces> : <>{t("noChange")}</>;
}

/** One column's cell: its figure and, below it, its difference from the baseline. */
function FigureCell({
  cell,
  kind,
  column,
  percent,
  className,
}: {
  cell: Cell;
  kind: Kind;
  column: string;
  /** A margin's % cell. */
  percent?: Cell;
  /** Its column's place on the grid. */
  className: string;
}) {
  // A margin can move by its % alone.
  const moved = cellChanges(cell) || (percent !== undefined && cellChanges(percent));
  return (
    <td role="cell" className={cn("py-3 tabular-nums", className)}>
      <span className="flex flex-col items-start gap-0.5">
        <span className={cn(moved && "font-semibold")}>
          <FigureText cell={cell} kind={kind} percent={percent} />
        </span>
        {cell.change && (
          <span
            className={cn(
              cell.change.state === "change" && moved
                ? "font-medium"
                : "text-caption text-muted-foreground",
            )}
          >
            <ChangeValue
              change={cell.change}
              kind={kind}
              column={column}
              points={percent?.change ?? undefined}
            />
          </span>
        )}
      </span>
    </td>
  );
}

/** The line's name, over its figures or beside them. */
function RowName({
  children,
  count,
  level = 0,
}: {
  children: ReactNode;
  count: Count;
  level?: 0 | 1;
}) {
  return (
    <th
      role="rowheader"
      scope="row"
      className={cn(
        NAME[count],
        "min-w-0 text-start font-normal wrap-anywhere",
        level === 1 && "ps-6 text-muted-foreground @2xl/comparison:ps-8",
      )}
    >
      {children}
    </th>
  );
}

/** A title across the table, folded with the rows it names when none of them changes. */
function TitleRow({
  scope,
  span,
  changed,
  className,
  children,
}: {
  /** The rows it names: a group's, or the next ones. */
  scope: "rowgroup" | "row";
  span: number;
  changed: boolean;
  className: string;
  children: ReactNode;
}) {
  return (
    <FoldRow changed={changed}>
      <th
        role="rowheader"
        scope={scope}
        colSpan={span}
        className={cn(
          "col-span-full border-b px-3 text-start font-semibold wrap-anywhere @2xl/comparison:px-4",
          className,
        )}
      >
        {children}
      </th>
    </FoldRow>
  );
}

function GroupTitle({ title, span, changed }: { title: string; span: number; changed: boolean }) {
  return (
    <TitleRow scope="rowgroup" span={span} changed={changed} className="bg-muted py-2">
      {title}
    </TitleRow>
  );
}

const LEAD_KIND: Record<LeadKey, Kind> = { effectiveRate: "rate", netMargin: "money" };

/** The leading figure's difference, read as better or worse. A missing one is said in `Glance`. */
function LeadChange({ head, lead }: { head: HeadColumn; lead: LeadKey }) {
  const t = useTranslations("Comparison");
  const format = useComparisonFormat();
  const { change } = head.lead;
  if (change?.state !== "change") return null;
  // The verdict, read in src/lib, decides; the text only says it.
  const pieces = format.change(change, LEAD_KIND[lead], head.leadPercent?.change) ?? [];
  if (head.verdict !== "better" && head.verdict !== "worse") {
    return <p className="text-small text-muted-foreground">{t("noChange")}</p>;
  }
  const Icon = head.verdict === "better" ? TrendingUpIcon : TrendingDownIcon;
  return (
    <p
      className={cn(
        "flex items-start gap-1.5 text-small font-semibold tabular-nums",
        head.verdict === "better" ? "text-status-ok-text" : "text-status-bad-text",
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <Pieces>{[...pieces, t(`verdict.${head.verdict}`)]}</Pieces>
    </p>
  );
}

type Reading = { head: HeadColumn; lead: LeadKey; other: LeadKey };

function useFigureName() {
  const t = useTranslations("Comparison");
  const summary = useTranslations("Summary");
  return (key: LeadKey) =>
    key === "effectiveRate" ? t("lines.effectiveRate") : summary("lines.netMargin");
}

/**
 * What stays in view of a scenario while its lines scroll: which one it is, its ⋯ and its leading
 * figure with the difference. As low as it can be; the rest is in `Glance`.
 */
function ColumnHead({
  column,
  baseline,
  index,
  count,
  reading,
  access,
  choose,
}: {
  column: ComparisonColumn;
  /** The baseline's name. */
  baseline: string;
  index: number;
  count: Count;
  /** The column's leading figure, with rate access. */
  reading: Reading | null;
  access: string;
  /** «Elegir», where the page offers choosing. */
  choose: ColumnChoose | null;
}) {
  const t = useTranslations("Comparison");
  const figureName = useFigureName();
  const nameId = useId();
  const lead = reading?.head.lead.figure;
  // Only that it has none: why can take many lines, and this stays in view. `Glance` says it.
  const missing = typeof lead === "object" && lead.state !== "absent" ? lead.state : null;
  return (
    <th
      id={columnHeadId(column.id)}
      // A choice made from the comparison moves the focus here.
      tabIndex={-1}
      role="columnheader"
      scope="col"
      aria-labelledby={nameId}
      className={cn("py-3 text-start font-normal", cellClass(index, count))}
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 truncate text-caption text-muted-foreground">
            {index === 0 ? t("baseline") : t("against", { name: baseline })}
          </p>
          <ColumnActions
            column={column}
            href={`/scenarios/${column.id}${access}`}
            choose={choose}
          />
        </div>
        {/* The whole width of its column, two lines at most; cut, it is still heard whole. */}
        <p
          id={nameId}
          className="line-clamp-2 min-w-0 text-heading font-semibold wrap-break-word hyphens-auto"
        >
          {column.name}
        </p>
        {reading && (
          <>
            <div>
              <p className="text-caption text-muted-foreground">{figureName(reading.lead)}</p>
              <p className="text-title font-semibold tabular-nums">
                {typeof missing === "string" ? (
                  <NoFigure state={missing} />
                ) : (
                  <FigureText
                    cell={reading.head.lead}
                    kind={LEAD_KIND[reading.lead]}
                    percent={reading.head.leadPercent}
                  />
                )}
              </p>
            </div>
            <LeadChange head={reading.head} lead={reading.lead} />
          </>
        )}
      </div>
    </th>
  );
}

/** Why a head has no leading figure, and why it has no difference. */
function LeadMissing({ head, lead, column }: Reading & { column: string }) {
  const t = useTranslations("Comparison");
  const why = useWhyNoAmount();
  const { figure, change } = head.lead;
  return (
    <>
      {typeof figure === "object" && figure.state !== "absent" && <p>{why(figure)}</p>}
      {change?.state === "missing" && (
        <p className="text-muted-foreground">
          {t(`leadMissing.${change.in}`, { figure: lead, name: column })}
        </p>
      )}
    </>
  );
}

/** The rest of a scenario at a glance: its state, its team, the other figure and its margin. */
function Glance({ column, reading }: { column: ComparisonColumn; reading: Reading | null }) {
  const t = useTranslations("Comparison");
  const summary = useTranslations("Summary");
  const figureName = useFigureName();
  const team =
    column.people + column.openRoles === 0
      ? t("noTeam")
      : t.rich("team", { people: column.people, openRoles: column.openRoles, nowrap });
  return (
    <div className="flex flex-col items-start gap-1.5">
      {(column.chosen || column.revision !== null) && (
        <p className="flex flex-wrap items-center gap-2">
          {column.chosen && <ChosenChip />}
          {column.revision !== null && (
            <Chip>{t("chosenRevision", { number: column.revision })}</Chip>
          )}
        </p>
      )}
      <p>{team}</p>
      {reading && (
        <>
          <LeadMissing {...reading} column={column.name} />
          <div className="tabular-nums">
            <p className="text-caption text-muted-foreground">
              {figureName(reading.other)}
              <span className="sr-only">: </span>
            </p>
            <FigureText
              cell={reading.head.other}
              kind={LEAD_KIND[reading.other]}
              percent={reading.head.otherPercent}
            />
          </div>
          {reading.head.status && (
            <Chip tone={STATUS_TONE[reading.head.status]}>
              {summary(`headline.status.${reading.head.status}`)}
            </Chip>
          )}
        </>
      )}
    </div>
  );
}

const LINE_KIND: Record<MoneyLineKey, Kind> = {
  revenue: "money",
  staffCost: "money",
  extraCosts: "money",
  directCost: "money",
  directMargin: "money",
  overhead: "money",
  buffer: "money",
  totalCost: "money",
  netMargin: "money",
  effectiveRate: "rate",
};

const PERSON_MARK = { enters: PlusIcon, leaves: MinusIcon, changes: PencilIcon } as const;

function personChangeText(
  change: PersonChange,
  t: ReturnType<typeof useTranslations<"Comparison">>,
  list: (items: string[]) => string,
) {
  if (change.kind !== "changes") return t(`person.${change.kind}`);
  return t("person.changes", { fields: list(change.fields.map((f) => t(`person.fields.${f}`))) });
}

type ComparisonViewProps = {
  comparison: Comparison;
  /** `?access=none` when the page was opened without rate access, kept on the scenario links. */
  access?: string;
  /**
   * The Server Actions that choose a column, where the page offers choosing: with rate access, to
   * whoever may choose (docs/domain.md, "Choosing a scenario").
   */
  choice?: ColumnChoiceActions;
};

/**
 * Two or three scenarios of one project side by side. It reads only, except choosing: a column
 * that is not chosen offers «Elegir» where the page passes the actions.
 */
export function ComparisonView({ comparison, access = "", choice }: ComparisonViewProps) {
  const t = useTranslations("Comparison");
  const summary = useTranslations("Summary");
  const format = useFormatter();
  const { columns } = comparison;
  const names = columns.map(({ name }) => name);
  const baselineName = names[0] ?? "";
  const count: Count = columns.length > 2 ? 3 : 2;
  const span = count + 1;
  const head = headline(comparison);
  const readings = columns.map((_, index): Reading | null =>
    head?.columns[index] ? { head: head.columns[index], lead: head.lead, other: head.other } : null,
  );
  const what = whatChanges(comparison);
  const fromRevision = columns.find(
    (column): column is ComparisonColumn & { revision: number } => column.revision !== null,
  );
  const list = (items: string[]) => format.list(items);

  const figureCells = (cells: readonly Cell[], kind: Kind, percent?: readonly Cell[]) =>
    cells.map((cell, index) => (
      <FigureCell
        key={columns[index]?.id}
        cell={cell}
        kind={kind}
        column={names[index] ?? ""}
        percent={percent?.[index]}
        className={cellClass(index, count)}
      />
    ));

  const textCell = (index: number, children: ReactNode) => (
    <td key={columns[index]?.id} role="cell" className={cn("py-3", cellClass(index, count))}>
      {children}
    </td>
  );

  const moneyRow = (row: MoneyRow) => (
    <FoldRow key={row.key} changed={what.money.has(row.key)}>
      <RowName count={count}>
        {row.key === "effectiveRate" || row.key === "extraCosts"
          ? t(`lines.${row.key}`)
          : summary(`lines.${row.key}`)}
      </RowName>
      {figureCells(row.cells, LINE_KIND[row.key], row.basisPoints)}
    </FoldRow>
  );

  /** A category's name as a row of its own, then its lines indented under it, folded together. */
  const categoryRows = (
    id: string,
    name: string,
    changed: boolean,
    rows: [label: string, cells: Cell[], kind?: Kind][],
  ) => [
    <TitleRow key={`${id}-name`} scope="row" span={span} changed={changed} className="py-3">
      {name}
    </TitleRow>,
    ...rows.map(([label, cells, kind = "hours"]) => (
      <FoldRow key={`${id}-${label}`} changed={changed}>
        <RowName count={count} level={1}>
          {label}
          {/* The title over it has no cells of its own, so nothing else ties it to the line. */}
          <span className="sr-only">, {name}</span>
        </RowName>
        {figureCells(cells, kind)}
      </FoldRow>
    )),
  ];

  const openCategories = openRoleCategories(comparison);

  return (
    <ColumnChoiceScope>
      <div className="@container/comparison flex flex-col gap-4">
        {choice && <ChoiceAnnouncer columns={columns} />}
        {fromRevision && (
          <p className="text-small text-muted-foreground">
            {t("chosenRevisionNote", { name: fromRevision.name, number: fromRevision.revision })}
          </p>
        )}
        <LineFold same={what.same} kept={what.kept}>
          <FacedColumn
            others={columns.slice(1).map(({ id, name }) => ({ id, name }))}
            className="group/faced relative overflow-clip rounded-lg border bg-card"
          >
            <table role="table" aria-label={t("table")} className={cn("text-small", TABLE[count])}>
              <thead role="rowgroup" className="contents">
                <tr role="row" className={cn(ROW, HEADS)}>
                  <th role="columnheader" scope="col" className={CORNER[count]}>
                    <span className="sr-only">{t("line")}</span>
                  </th>
                  {columns.map((column, index) => (
                    <ColumnHead
                      key={column.id}
                      column={column}
                      baseline={baselineName}
                      index={index}
                      count={count}
                      reading={readings[index] ?? null}
                      access={access}
                      choose={
                        choice && comparison.rateAccess && comparison.money.choices[index]
                          ? {
                              ...choice,
                              choice: comparison.money.choices[index],
                              projectName: comparison.project.name,
                            }
                          : null
                      }
                    />
                  ))}
                </tr>
              </thead>

              {/* Never folded: it says what each scenario is, not what changes. */}
              <tbody role="rowgroup" className="contents">
                <tr role="row" className={ROW}>
                  <RowName count={count}>{t("glance")}</RowName>
                  {columns.map((column, index) =>
                    textCell(index, <Glance column={column} reading={readings[index] ?? null} />),
                  )}
                </tr>
              </tbody>

              {comparison.rateAccess && (
                <>
                  <tbody role="rowgroup" className="contents">
                    <GroupTitle
                      title={t("sections.result")}
                      span={span}
                      changed={what.money.size > 0 || what.status || what.extraCostList}
                    />
                    {comparison.money.lines.map(moneyRow)}
                    <FoldRow changed={what.status}>
                      <RowName count={count}>{t("lines.status")}</RowName>
                      {comparison.money.status.map((status, index) =>
                        textCell(
                          index,
                          status === null ? (
                            <span className="text-muted-foreground">{t("noStatus")}</span>
                          ) : (
                            <Chip tone={STATUS_TONE[status]}>
                              {summary(`headline.status.${status}`)}
                            </Chip>
                          ),
                        ),
                      )}
                    </FoldRow>
                    <FoldRow changed={what.extraCostList}>
                      <RowName count={count}>{t("lines.extraCostList")}</RowName>
                      {comparison.money.extraCosts.map((extras, index) =>
                        textCell(
                          index,
                          extras.length === 0 ? (
                            <span className="text-muted-foreground">{t("noExtraCosts")}</span>
                          ) : (
                            <ul className="flex flex-col gap-1">
                              {extras.map((extra) => (
                                <li key={extra.id} className="flex flex-col">
                                  <span className="wrap-anywhere">
                                    {extra.label ?? summary(`lines.extraCost.${extra.kind}`)}
                                  </span>
                                  <span className="tabular-nums">
                                    <FigureValue figure={extra.cents} kind="money" />
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ),
                        ),
                      )}
                    </FoldRow>
                  </tbody>

                  <tbody role="rowgroup" className="contents">
                    <GroupTitle
                      title={t("sections.categories")}
                      span={span}
                      changed={what.categoryCosts.size > 0}
                    />
                    {comparison.money.categories.map((row) => (
                      <FoldRow
                        key={row.categoryId}
                        changed={what.categoryCosts.has(row.categoryId)}
                      >
                        <RowName count={count}>
                          <span className="flex flex-col gap-0.5">
                            {
                              comparison.categories.find((c) => c.categoryId === row.categoryId)
                                ?.name
                            }
                            {/* Rule j: wherever a category's cost shows, so does the warning. */}
                            {row.small && (
                              <span className="text-caption text-muted-foreground">
                                {summary("categories.small")}
                              </span>
                            )}
                          </span>
                        </RowName>
                        {figureCells(row.cost, "money")}
                      </FoldRow>
                    ))}
                  </tbody>
                </>
              )}

              <tbody role="rowgroup" className="contents">
                <GroupTitle
                  title={t("sections.hours")}
                  span={span}
                  changed={
                    what.hours.nominal || what.hours.effective || what.categoryHours.size > 0
                  }
                />
                <FoldRow changed={what.hours.nominal}>
                  <RowName count={count}>{t("lines.nominalHours")}</RowName>
                  {figureCells(comparison.hours.nominal, "hours")}
                </FoldRow>
                <FoldRow changed={what.hours.effective}>
                  <RowName count={count}>{t("lines.effectiveHours")}</RowName>
                  {figureCells(comparison.hours.effective, "hours")}
                </FoldRow>
                {comparison.categories.flatMap((category) =>
                  categoryRows(
                    category.categoryId,
                    category.name,
                    what.categoryHours.has(category.categoryId),
                    [
                      [t("lines.nominalHours"), category.nominalHours],
                      [t("lines.effectiveHours"), category.effectiveHours],
                    ],
                  ),
                )}
              </tbody>

              {openCategories.length > 0 && (
                <tbody role="rowgroup" className="contents">
                  <GroupTitle
                    title={t("sections.openRoles")}
                    span={span}
                    changed={what.openRoles.size > 0}
                  />
                  {openCategories.flatMap((category) =>
                    categoryRows(
                      `open-${category.categoryId}`,
                      category.name,
                      what.openRoles.has(category.categoryId),
                      [
                        [t("lines.openRoles"), category.openRoles, "count"],
                        [t("lines.openRoleHours"), category.openRoleHours],
                      ],
                    ),
                  )}
                </tbody>
              )}

              <tbody role="rowgroup" className="contents">
                <GroupTitle
                  title={t("sections.people")}
                  span={span}
                  changed={what.people.size > 0}
                />
                {comparison.people.map((row) => (
                  <FoldRow key={row.person.id} changed={what.people.has(row.person.id)}>
                    <RowName count={count}>{row.person.name}</RowName>
                    {row.seats.map((seats, index) => {
                      const change = row.changes[index];
                      const Mark =
                        change && change.kind in PERSON_MARK
                          ? PERSON_MARK[change.kind as keyof typeof PERSON_MARK]
                          : null;
                      return textCell(
                        index,
                        <span className="flex flex-col gap-0.5">
                          {change && change.kind !== "absent" && change.kind !== "same" && (
                            <span className="flex items-center gap-1.5 font-semibold">
                              {Mark && <Mark aria-hidden className="size-4 shrink-0" />}
                              {personChangeText(change, t, list)}
                            </span>
                          )}
                          {seats.length === 0 ? (
                            <span className="text-muted-foreground">{t("absent")}</span>
                          ) : (
                            seats.map((seat, n) => (
                              <span key={n} className="text-muted-foreground">
                                {t.rich("person.seat", { ...seat, nowrap })}
                              </span>
                            ))
                          )}
                          {change?.kind === "same" && (
                            <span className="text-caption text-muted-foreground">
                              {t("person.same")}
                            </span>
                          )}
                        </span>,
                      );
                    })}
                  </FoldRow>
                ))}
              </tbody>
            </table>
          </FacedColumn>
        </LineFold>
      </div>
    </ColumnChoiceScope>
  );
}
