"use client";

import { ChevronRightIcon, TriangleAlertIcon, UserIcon, UserRoundSearchIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import {
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from "react";

import { useDayRange } from "@/components/format/use-day-range";
import { MemberMenu } from "@/components/team-editing/member-menu";
import { useOverAllocationDetail } from "@/components/team-views/over-allocation";
import { useOutsidePeriodDetail } from "@/components/team-views/period-flags";
import type { TeamEditing } from "@/components/team-editing/team-editing";
import type { LayoutNode } from "@/lib/layout/compact-layout";
import { type GridFocus, treegridMove } from "@/lib/team-table/keyboard";
import { type VisibleRow, teamRows, teamTotals, visibleRows } from "@/lib/team-table/rows";
import type { AssignmentCard } from "@/lib/team-tree/cards";
import { cn } from "@/lib/utils";

export type TeamTableProps = {
  team: { id: string; reportsTo: string | null }[];
  /** The tree's layout: the table lists siblings in the order the tree reads them. */
  nodes: LayoutNode[];
  cards: AssignmentCard[];
  /** The selected assignment, shared with the tree view; null when nothing is selected. */
  selected: string | null;
  /** Called when a row or one of its cells takes focus. */
  onSelect: (id: string) => void;
  /** The rows whose reports are hidden. */
  collapsed: ReadonlySet<string>;
  onCollapsedChange: (next: ReadonlySet<string>) => void;
  /** The rows' menus; null for a team that cannot be edited here. */
  editing?: TeamEditing | null;
};

/** The brief's columns, in order; the keys name their headers in "TeamTable.columns". */
const COLUMNS = [
  "role",
  "person",
  "category",
  "reportsTo",
  "allocation",
  "weeklyHours",
  "dates",
  "nominalHours",
  "effectiveHours",
] as const;

type Column = (typeof COLUMNS)[number];

const NUMERIC = new Set<Column>(["allocation", "weeklyHours", "nominalHours", "effectiveHours"]);

/**
 * Each cell's padding: tight, so the nine columns fit the table area left at 1280 px with the bench
 * (about 760 px; Linux fonts need more room than macOS ones), with room at the start of the first
 * one for the selected row's bar.
 */
const padding = (index: number) => cn("py-2", index === 0 ? "ps-3 pe-1.5" : "px-1.5");

/** Text wraps, so the columns fit; numbers never break. */
const wrapping = (column: Column) => (NUMERIC.has(column) ? "whitespace-nowrap" : "break-words");

/** The totals footer's row: reached with the grid keys like any row, but never selected. */
const TOTALS_ROW = "totals";

/**
 * The table view of the canvas brief: the team as a WAI-ARIA treegrid, structure and hours only,
 * never money. Controlled: the selection and the collapsed rows live with the caller, so the tree
 * and the table can share them.
 */
export function TeamTable({
  team,
  nodes,
  cards,
  selected,
  onSelect,
  collapsed,
  onCollapsedChange,
  editing = null,
}: TeamTableProps) {
  const t = useTranslations("TeamTable");
  const tEditing = useTranslations("TeamEditing");
  /** The row whose menu is open. */
  const [menuFor, setMenuFor] = useState<string | null>(null);
  /** The row or cell the menu opened from, which gets focus back on Escape. */
  const menuFrom = useRef<HTMLElement | null>(null);
  const format = useFormatter();
  const dayRange = useDayRange();
  const outsideDetail = useOutsidePeriodDetail();
  const overDetail = useOverAllocationDetail();
  const tOver = useTranslations("OverAllocation");
  const instructions = useId();
  const table = useRef<HTMLTableElement>(null);
  /** The focused cell's column, kept for the row it belongs to; null while the row has focus. */
  const [cell, setCell] = useState<GridFocus | null>(null);
  const rows = visibleRows(teamRows(team, nodes, cards), collapsed);
  /** What the grid keys move through: the visible rows, then the totals footer. */
  const navigable = [
    ...rows,
    { id: TOTALS_ROW, parentId: null, hasChildren: false, expanded: false },
  ];
  const totals = teamTotals(cards);
  const hours = (value: number) => format.number(value, { maximumFractionDigits: 2 });

  // One tab stop: the footer while it has focus, else the selected row (or its focused cell),
  // else the first row.
  const tabStop: GridFocus | null =
    cell?.row === TOTALS_ROW
      ? cell
      : selected !== null && rows.some((row) => row.id === selected)
        ? { row: selected, column: cell?.row === selected ? cell.column : null }
        : rows[0]
          ? { row: rows[0].id, column: null }
          : null;

  const footerTabStop = tabStop?.row === TOTALS_ROW ? tabStop : null;

  function toggle(id: string, expanded: boolean) {
    const next = new Set(collapsed);
    if (expanded) next.delete(id);
    else next.add(id);
    onCollapsedChange(next);
  }

  /** The row or cell an event comes from. */
  function focusOf(target: EventTarget): GridFocus | null {
    if (!(target instanceof HTMLElement)) return null;
    const row = target.closest<HTMLElement>("[data-row]")?.dataset.row;
    if (row === undefined) return null;
    const column = target.closest<HTMLElement>("[data-column]")?.dataset.column;
    return { row, column: column === undefined ? null : Number(column) };
  }

  function onFocus(event: FocusEvent<HTMLTableElement>) {
    const focus = focusOf(event.target);
    if (!focus) return;
    setCell(focus);
    if (focus.row !== TOTALS_ROW && focus.row !== selected) onSelect(focus.row);
  }

  /** The row's own element, which gets focus back when its menu closes untouched. */
  const rowElement = (id: string) =>
    table.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`) ?? null;

  function onKeyDown(event: KeyboardEvent<HTMLTableElement>) {
    if (event.altKey || event.metaKey || event.shiftKey) return;
    const focus = focusOf(event.target);
    // Enter on a row or one of its cells opens the row's menu (canvas brief, "Keyboard parity").
    if (event.key === "Enter" && editing && focus && focus.row !== TOTALS_ROW) {
      event.preventDefault();
      menuFrom.current = event.target as HTMLElement;
      setMenuFor(focus.row);
      return;
    }
    const move =
      focus && treegridMove(event.key, focus, navigable, COLUMNS.length, { ctrl: event.ctrlKey });
    if (!move) return;
    event.preventDefault();
    if (move.toggle) toggle(move.toggle.id, move.toggle.expanded);
    const row = table.current?.querySelector<HTMLElement>(
      `[data-row="${CSS.escape(move.focus.row)}"]`,
    );
    const target =
      move.focus.column === null
        ? row
        : row?.querySelector<HTMLElement>(`[data-column="${move.focus.column}"]`);
    target?.focus();
  }

  function value(row: VisibleRow, column: Column): ReactNode {
    const { card } = row;
    switch (column) {
      case "role":
        return (
          <span
            className="flex items-center gap-1"
            style={{ paddingInlineStart: `${(row.level - 1) * 1.25}rem` }}
          >
            {row.hasChildren ? (
              <span
                data-toggle=""
                aria-hidden
                className="-m-1 shrink-0 cursor-pointer rounded p-1 hover:bg-muted"
                onClick={() => toggle(row.id, !row.expanded)}
              >
                <ChevronRightIcon
                  className={cn("size-4 transition-transform motion-reduce:transition-none", {
                    "rotate-90": row.expanded,
                  })}
                />
              </span>
            ) : (
              <span aria-hidden className="size-4 shrink-0" />
            )}
            <span className="min-w-0 font-medium">{card.title}</span>
          </span>
        );
      case "person": {
        const PersonIcon = card.person ? UserIcon : UserRoundSearchIcon;
        return (
          <span className="flex items-center gap-1">
            <PersonIcon aria-hidden className="size-3.5 shrink-0" />
            {card.person ?? t("openRole")}
          </span>
        );
      }
      case "category":
        if (!card.missingRate) return card.category;
        return (
          <>
            {card.category}
            {/* Read as two parts, like the tree's card. */}
            <span className="sr-only">, </span>
            <span
              data-missing-rate=""
              className="ms-1 inline-flex items-center gap-0.5 text-caption"
            >
              <TriangleAlertIcon aria-hidden className="size-3.5 shrink-0 text-status-warn" />
              {t("missingRate")}
            </span>
          </>
        );
      case "reportsTo":
        return row.reportsTo ?? <span className="text-muted-foreground">{t("noManager")}</span>;
      case "allocation":
        return format.number(card.allocation / 100, { style: "percent" });
      case "weeklyHours":
        return hours(card.allocatedWeeklyHours);
      case "dates": {
        const dates = card.dates ? (
          <span className="whitespace-nowrap">{dayRange(card.dates.start, card.dates.end)}</span>
        ) : (
          <span className="text-muted-foreground">{t("wholeProject")}</span>
        );
        if (!card.outsidePeriod && !card.overAllocated) return dates;
        return (
          // Positioned, so the text only a screen reader hears stays inside the table's scroller
          // instead of widening the page.
          <span className="relative block">
            {dates}
            {/* Read as parts, like the tree's card. */}
            {card.outsidePeriod && (
              <>
                <span className="sr-only">, </span>
                <span
                  data-outside-period=""
                  className="mt-0.5 flex items-start gap-0.5 text-caption"
                >
                  <TriangleAlertIcon
                    aria-hidden
                    className="mt-px size-3.5 shrink-0 text-status-warn"
                  />
                  {outsideDetail(card.outsidePeriod)}
                </span>
              </>
            )}
            {card.overAllocated && (
              <>
                <span className="sr-only">, </span>
                {/*
                  The table has no room for the weeks: it says how many, and a screen reader hears
                  them all. The tree's tooltip and the bench list them too.
                */}
                <span
                  data-over-allocated=""
                  className="mt-0.5 flex items-start gap-0.5 text-caption"
                >
                  <TriangleAlertIcon
                    aria-hidden
                    className="mt-0.5 size-3 shrink-0 text-status-bad"
                  />
                  <span aria-hidden>{tOver("short", { count: card.overAllocated.length })}</span>
                  <span className="sr-only">{overDetail(card.overAllocated)}</span>
                </span>
              </>
            )}
          </span>
        );
      }
      case "nominalHours":
        return hours(card.nominalHours);
      case "effectiveHours":
        return hours(card.effectiveHours);
    }
  }

  return (
    <>
      <p id={instructions} className="sr-only">
        {t("instructions")}
        {editing && ` ${tEditing("instructions")}`}
      </p>
      {/* A table wider than its area scrolls inside it, not the page, with a shadow at each edge
          that has more to show. */}
      <div className="overflow-x-auto scroll-shadow-x">
        <table
          ref={table}
          role="treegrid"
          onFocus={onFocus}
          onKeyDown={onKeyDown}
          aria-label={t("label")}
          aria-describedby={instructions}
          className="w-full border-collapse text-body"
        >
          <thead role="rowgroup">
            <tr role="row" className="border-b">
              {COLUMNS.map((column, index) => (
                <th
                  key={column}
                  role="columnheader"
                  scope="col"
                  // Headers wrap to two lines, aligned on the bottom one.
                  className={cn(
                    padding(index),
                    "text-start align-bottom text-caption font-medium text-muted-foreground",
                    NUMERIC.has(column) && "text-end",
                  )}
                >
                  {t(`columns.${column}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((row) => {
              const isSelected = row.id === selected;
              const rowTabStop = tabStop?.row === row.id ? tabStop : null;
              return (
                <tr
                  key={row.id}
                  role="row"
                  data-row={row.id}
                  aria-level={row.level}
                  aria-setsize={row.setSize}
                  aria-posinset={row.posInSet}
                  aria-expanded={row.hasChildren ? row.expanded : undefined}
                  aria-selected={isSelected}
                  tabIndex={rowTabStop?.column === null ? 0 : -1}
                  // The pointer's way to the menu: a right click on the row.
                  onContextMenu={
                    editing
                      ? (event) => {
                          event.preventDefault();
                          onSelect(row.id);
                          menuFrom.current = rowElement(row.id);
                          setMenuFor(row.id);
                        }
                      : undefined
                  }
                  className={cn(
                    "cursor-pointer border-b focus-visible:-outline-offset-2",
                    isSelected ? "bg-selected text-selected-foreground" : "hover:bg-muted/50",
                  )}
                >
                  {COLUMNS.map((column, index) => (
                    <td
                      key={column}
                      role="gridcell"
                      data-column={index}
                      tabIndex={rowTabStop?.column === index ? 0 : -1}
                      className={cn(
                        padding(index),
                        wrapping(column),
                        "focus-visible:-outline-offset-2",
                        NUMERIC.has(column) && "text-end tabular-nums",
                        index === 0 && "relative",
                      )}
                    >
                      {isSelected && index === 0 && (
                        // The selected row's mark beyond its colour: a bar at its start, set in
                        // from the table's edge so it never blends with the window's frame.
                        <span
                          data-selected-marker=""
                          aria-hidden
                          className="absolute inset-y-1.5 start-1 w-1 rounded-full bg-primary"
                        />
                      )}
                      {value(row, column)}
                      {editing && index === 0 && (
                        <MemberMenu
                          id={row.id}
                          editing={editing}
                          open={menuFor === row.id}
                          onOpenChange={(open) => setMenuFor(open ? row.id : null)}
                          owner={() =>
                            menuFrom.current?.isConnected ? menuFrom.current : rowElement(row.id)
                          }
                          trigger="anchor"
                          className="absolute start-3 bottom-0"
                        />
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
          <tfoot role="rowgroup">
            <tr
              role="row"
              data-row={TOTALS_ROW}
              aria-level={1}
              tabIndex={footerTabStop?.column === null ? 0 : -1}
              className="font-medium focus-visible:-outline-offset-2"
            >
              {COLUMNS.map((column, index) => {
                const cellProps = {
                  "data-column": index,
                  tabIndex: footerTabStop?.column === index ? 0 : -1,
                  className: cn(
                    padding(index),
                    wrapping(column),
                    "focus-visible:-outline-offset-2",
                    NUMERIC.has(column) ? "text-end tabular-nums" : "text-start",
                  ),
                };
                if (index === 0) {
                  return (
                    <th key={column} role="rowheader" scope="row" {...cellProps}>
                      {t("total")}
                    </th>
                  );
                }
                return (
                  <td key={column} role="gridcell" {...cellProps}>
                    {column === "nominalHours" && hours(totals.nominalHours)}
                    {column === "effectiveHours" && hours(totals.effectiveHours)}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}
