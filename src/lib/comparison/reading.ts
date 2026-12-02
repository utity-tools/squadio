import type { MarginStatus } from "@/lib/costing/calculate-scenario";

import type { Cell, Change, Comparison, MoneyLineKey, MoneyRow } from "./compare";

// docs/domain.md, "What it shows first": how a comparison reads. The leading figure and its verdict
// head each column; below, only the lines that change unless every line is asked for.

/** The figures that can lead: the effective rate with a fixed price, net margin in T&M. */
export type LeadKey = "effectiveRate" | "netMargin";

/** A leading figure's difference read as the user reads it: more is better. */
export type Verdict = "better" | "worse" | "same";

export type HeadColumn = {
  lead: Cell;
  /** Net margin's %, when it leads. */
  leadPercent?: Cell;
  other: Cell;
  /** Net margin's %, when it is the other figure. */
  otherPercent?: Cell;
  status: MarginStatus | null;
  /** Null in the baseline's column and when the leading figure has no difference. */
  verdict: Verdict | null;
};

export type Headline = { lead: LeadKey; other: LeadKey; columns: HeadColumn[] };

/**
 * A difference's verdict, more being better. A margin whose amount does not move is read by its %;
 * none without a difference, never one guessed from a missing figure.
 */
export function verdict(change: Change | null, points?: Change | null): Verdict | null {
  if (change === null || change.state !== "change") return null;
  const value = change.value === 0 && points?.state === "change" ? points.value : change.value;
  return value > 0 ? "better" : value < 0 ? "worse" : "same";
}

function rowOf(lines: readonly MoneyRow[], key: LeadKey): MoneyRow {
  const row = lines.find((line) => line.key === key);
  if (!row) throw new Error(`The comparison has no ${key} line`);
  return row;
}

/** Each column's head: its leading figure, its verdict, the other figure and the status. */
export function headline(comparison: Comparison): Headline | null {
  if (!comparison.rateAccess) return null;
  const lead: LeadKey = comparison.project.pricingModel === "fixed" ? "effectiveRate" : "netMargin";
  const other: LeadKey = lead === "effectiveRate" ? "netMargin" : "effectiveRate";
  const leadRow = rowOf(comparison.money.lines, lead);
  const otherRow = rowOf(comparison.money.lines, other);
  return {
    lead,
    other,
    columns: comparison.columns.map((_, index): HeadColumn => {
      const cell = leadRow.cells[index];
      const otherCell = otherRow.cells[index];
      if (!cell || !otherCell) throw new Error("A line has a cell per column");
      const leadPercent = leadRow.basisPoints?.[index];
      const otherPercent = otherRow.basisPoints?.[index];
      return {
        lead: cell,
        ...(leadPercent ? { leadPercent } : {}),
        other: otherCell,
        ...(otherPercent ? { otherPercent } : {}),
        status: comparison.money.status[index] ?? null,
        verdict: verdict(cell.change, leadPercent?.change),
      };
    }),
  };
}

/** Whether a cell moves from the baseline: a difference that is not 0 or is missing. */
export function cellChanges({ change }: Cell): boolean {
  return change !== null && (change.state === "missing" || change.value !== 0);
}

/** Whether a line changes: a cell, in some column, that moves from the baseline. */
export function changes(cells: readonly Cell[]): boolean {
  return cells.some(cellChanges);
}

/** What changes, by line; `same` counts the lines that fold away. */
export type WhatChanges = {
  money: Set<MoneyLineKey>;
  status: boolean;
  /** The list of extra costs follows their sum. */
  extraCostList: boolean;
  categoryCosts: Set<string>;
  hours: { nominal: boolean; effective: boolean };
  /** A category's nominal and effective hours, folded together. */
  categoryHours: Set<string>;
  /** Categories with an open role in some column whose count or hours move. */
  openRoles: Set<string>;
  people: Set<string>;
  same: number;
  /** The lines that change: none when the teams read the same. */
  kept: number;
};

/** The categories with an open role in some column: the only ones the open roles list. */
export function openRoleCategories(comparison: Comparison) {
  return comparison.categories.filter((category) =>
    category.openRoles.some(({ figure }) => typeof figure === "number" && figure > 0),
  );
}

/** Which lines change, by docs/domain.md's rules, and how many fold away. */
export function whatChanges(comparison: Comparison): WhatChanges {
  let same = 0;
  let kept = 0;
  const keep = (changed: boolean, lines = 1) => {
    if (changed) kept += lines;
    else same += lines;
    return changed;
  };
  const ids = <T>(items: readonly T[], idOf: (item: T) => string, test: (item: T) => boolean) =>
    new Set(items.filter(test).map(idOf));

  const money = new Set<MoneyLineKey>();
  let status = false;
  let extraCostList = false;
  let categoryCosts = new Set<string>();
  if (comparison.rateAccess) {
    for (const row of comparison.money.lines) {
      if (keep(changes(row.cells) || (row.basisPoints ? changes(row.basisPoints) : false))) {
        money.add(row.key);
      }
    }
    const [first, ...rest] = comparison.money.status;
    status = keep(rest.some((s) => s !== first));
    extraCostList = keep(money.has("extraCosts"));
    categoryCosts = ids(
      comparison.money.categories,
      ({ categoryId }) => categoryId,
      ({ cost }) => keep(changes(cost)),
    );
  }

  const hours = {
    nominal: keep(changes(comparison.hours.nominal)),
    effective: keep(changes(comparison.hours.effective)),
  };
  const categoryHours = ids(
    comparison.categories,
    ({ categoryId }) => categoryId,
    (row) => keep(changes(row.nominalHours) || changes(row.effectiveHours), 2),
  );
  const openRoles = ids(
    openRoleCategories(comparison),
    ({ categoryId }) => categoryId,
    (row) => keep(changes(row.openRoles) || changes(row.openRoleHours), 2),
  );
  const people = ids(
    comparison.people,
    ({ person }) => person.id,
    (row) =>
      keep(
        row.changes.some(
          (change) => change !== null && change.kind !== "same" && change.kind !== "absent",
        ),
      ),
  );

  return {
    money,
    status,
    extraCostList,
    categoryCosts,
    hours,
    categoryHours,
    openRoles,
    people,
    same,
    kept,
  };
}
