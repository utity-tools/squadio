"use client";

import { ChevronRightIcon, TriangleAlertIcon, UserIcon, UserRoundSearchIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import {
  type CSSProperties,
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
import {
  type VisibleRow,
  teamHeadcount,
  teamRows,
  teamTotals,
  visibleRows,
} from "@/lib/team-table/rows";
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

/** E-07's columns, in order; the keys name their headers in "TeamTable.columns". */
const COLUMNS = ["team", "allocation", "dates", "effectiveHours"] as const;

/** A last column for the rows' menus, only where the team can be edited. */
const ACTIONS = "actions";

type Column = (typeof COLUMNS)[number] | typeof ACTIONS;

const NUMERIC = new Set<Column>(["allocation", "effectiveHours"]);

/**
 * E-07's tracks, where the table has room (a container query, so the table's own width decides):
 * who takes the free room, the figures and dates fixed widths, so every row lines up with the
 * header; one more for the menu's button. In a narrower area each row is a card: who fills the
 * role on its own line, the figures wrapped under it, the menu's button at its end.
 */
const grid = (editing: boolean) =>
  cn(
    "flex flex-wrap items-baseline gap-x-3 px-4",
    "@2xl:grid @2xl:items-start @2xl:gap-x-4",
    editing
      ? "@2xl:grid-cols-[minmax(0,1fr)_7rem_11rem_7rem_2.75rem]"
      : "@2xl:grid-cols-[minmax(0,1fr)_7rem_11rem_7rem]",
  );

/** The hours' unit: a card has no header to say it, so it shows there, for the eye only. */
function HoursUnit({ unit }: { unit: string }) {
  return (
    <span data-unit="" aria-hidden className="@2xl:hidden">
      {"\u00a0"}
      {unit}
    </span>
  );
}

/** Whether an event comes from a row's "…" button. */
const isMenuButton = (target: EventTarget) =>
  target instanceof HTMLElement && target.closest("button") !== null;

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
  const table = useRef<HTMLDivElement>(null);
  /** The focused cell's column, kept for the row it belongs to; null while the row has focus. */
  const [cell, setCell] = useState<GridFocus | null>(null);
  const rows = visibleRows(teamRows(team, nodes, cards), collapsed);
  /** What the grid keys move through: the visible rows, then the totals footer. */
  const navigable = [
    ...rows,
    { id: TOTALS_ROW, parentId: null, hasChildren: false, expanded: false },
  ];
  const totals = teamTotals(cards);
  const headcount = teamHeadcount(cards);
  const columns: readonly Column[] = editing ? [...COLUMNS, ACTIONS] : COLUMNS;
  const tracks = grid(editing !== null);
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

  function onFocus(event: FocusEvent<HTMLDivElement>) {
    const focus = focusOf(event.target);
    if (!focus) return;
    // The "…" button is the pointer's way to the menu, out of the tab order: the row stays the
    // tab stop.
    if (isMenuButton(event.target)) focus.column = null;
    setCell(focus);
    if (focus.row !== TOTALS_ROW && focus.row !== selected) onSelect(focus.row);
  }

  /** The row's own element, which gets focus back when its menu closes untouched. */
  const rowElement = (id: string) =>
    table.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`) ?? null;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // Keys on the "…" button, focused by a click, are the menu's.
    if (event.defaultPrevented || isMenuButton(event.target)) return;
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
      focus && treegridMove(event.key, focus, navigable, columns.length, { ctrl: event.ctrlKey });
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

  /**
   * The flags of a row, each on a line of its own under who fills the role: amber text, or the
   * selected row's own where amber would not read on its background; the icon stays amber.
   */
  function flags({ card }: VisibleRow, selected: boolean): ReactNode {
    const flag = cn(
      "flex items-start gap-1.5 text-small",
      selected ? "text-selected-foreground" : "text-status-warn-text",
    );
    const icon = (
      <TriangleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-status-warn" />
    );
    return (
      <>
        {card.missingRate && (
          <>
            <span className="sr-only">, </span>
            <span data-missing-rate="" className={flag}>
              {icon}
              {t("missingRate")}
            </span>
          </>
        )}
        {card.outsidePeriod && (
          <>
            <span className="sr-only">, </span>
            <span data-outside-period="" className={flag}>
              {icon}
              {outsideDetail(card.outsidePeriod)}
            </span>
          </>
        )}
        {card.overAllocated && (
          <>
            <span className="sr-only">, </span>
            {/* The row has no room for the weeks: it says how many, and a screen reader hears
                them all. The tree's tooltip and the bench list them too. */}
            <span data-over-allocated="" className={flag}>
              {icon}
              <span aria-hidden>{tOver("short", { count: card.overAllocated.length })}</span>
              <span className="sr-only">{overDetail(card.overAllocated)}</span>
            </span>
          </>
        )}
      </>
    );
  }

  function value(row: VisibleRow, column: Column): ReactNode {
    const { card } = row;
    switch (column) {
      case "team": {
        const PersonIcon = card.person ? UserIcon : UserRoundSearchIcon;
        return (
          // The indent says whom the row reports to; the screen reader hears its level.
          <span
            className="flex min-w-0 items-start gap-2"
            style={{ paddingInlineStart: "var(--indent)" }}
          >
            {row.hasChildren ? (
              <span
                data-toggle=""
                aria-hidden
                className="grid size-(--toggle) shrink-0 cursor-pointer place-items-center rounded-md hover:bg-muted"
                onClick={() => toggle(row.id, !row.expanded)}
              >
                <ChevronRightIcon
                  className={cn("size-4 transition-transform motion-reduce:transition-none", {
                    "rotate-90": row.expanded,
                  })}
                />
              </span>
            ) : (
              <span data-toggle-space="" aria-hidden className="size-(--toggle) shrink-0" />
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5 break-words">
              <span data-title="" className="font-semibold">
                {card.title}
              </span>
              {/* Read as parts, like the tree's card. */}
              <span className="sr-only">, </span>
              <span
                data-person=""
                className="flex items-start gap-1.5 text-small text-muted-foreground"
              >
                <PersonIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0">
                  {card.person ?? t("openRole")} · {card.category}
                </span>
              </span>
              {flags(row, row.id === selected)}
            </span>
          </span>
        );
      }
      case "allocation":
        return format.number(card.allocation / 100, { style: "percent" });
      case "dates":
        return card.dates ? (
          <span className="whitespace-nowrap">{dayRange(card.dates.start, card.dates.end)}</span>
        ) : (
          t("wholeProject")
        );
      case "effectiveHours":
        return (
          <>
            {hours(card.effectiveHours)}
            <HoursUnit unit={t("hoursUnit")} />
          </>
        );
      case ACTIONS:
        return (
          editing && (
            <MemberMenu
              id={row.id}
              editing={editing}
              open={menuFor === row.id}
              onOpenChange={(open) => setMenuFor(open ? row.id : null)}
              owner={() => (menuFrom.current?.isConnected ? menuFrom.current : rowElement(row.id))}
              onTriggerPress={() => {
                onSelect(row.id);
                menuFrom.current = rowElement(row.id);
              }}
              trigger="button"
              className="size-8 border-transparent bg-transparent pointer-coarse:size-11"
            />
          )
        );
    }
  }

  /** A cell's look, by its column: on a card, the figures line up under the role's title. */
  const cellClass = (column: Column) =>
    cn(
      "min-w-0 focus-visible:-outline-offset-2 @2xl:py-3",
      column === "team" ? "w-full pt-3 pb-1 @2xl:w-auto" : "pb-3 text-small",
      column === "allocation" && "@max-2xl:ps-[calc(var(--indent)+var(--toggle)+0.5rem)]",
      NUMERIC.has(column) && "whitespace-nowrap tabular-nums @2xl:text-end",
      column === "dates" && "text-muted-foreground",
      column === "effectiveHours" && "font-semibold",
      column === ACTIONS && "-my-1 flex justify-end @max-2xl:ms-auto @max-2xl:-mt-1",
    );

  return (
    <>
      <p id={instructions} className="sr-only">
        {t("instructions")}
        {editing && ` ${tEditing("instructions")}`}
      </p>
      {/* E-07: a card, whose own width lays the rows out as a table or as cards. */}
      <div className="@container overflow-hidden rounded-lg border bg-card">
        <div
          ref={table}
          role="treegrid"
          onFocus={onFocus}
          onKeyDown={onKeyDown}
          aria-label={t("label")}
          aria-describedby={instructions}
          aria-colcount={columns.length}
          className="text-body"
        >
          <div role="rowgroup">
            <div
              role="row"
              // A card has no room for it: a screen reader still hears every header.
              className={cn(
                tracks,
                "border-b bg-muted text-small font-medium text-muted-foreground @max-2xl:sr-only",
              )}
            >
              {columns.map((column) => (
                <div
                  key={column}
                  role="columnheader"
                  className={cn("py-2", NUMERIC.has(column) && "text-end")}
                >
                  <span className={cn(column === ACTIONS && "sr-only")}>
                    {t(`columns.${column}`)}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div role="rowgroup" data-body="" className="divide-y">
            {rows.map((row) => {
              const isSelected = row.id === selected;
              const rowTabStop = tabStop?.row === row.id ? tabStop : null;
              return (
                <div
                  key={row.id}
                  role="row"
                  data-row={row.id}
                  aria-level={row.level}
                  aria-setsize={row.setSize}
                  aria-posinset={row.posInSet}
                  aria-expanded={row.hasChildren ? row.expanded : undefined}
                  aria-selected={isSelected}
                  tabIndex={rowTabStop?.column === null ? 0 : -1}
                  // The row's indent, which a card's figures line up with.
                  style={{ "--indent": `${(row.level - 1) * 1.5}rem` } as CSSProperties}
                  // The pointer's way to the menu: a right click on the row, or its "…".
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
                    tracks,
                    // The chevron's width, larger on a coarse pointer.
                    "cursor-pointer [--toggle:1.5rem] focus-visible:-outline-offset-2 pointer-coarse:[--toggle:2.75rem]",
                    isSelected ? "bg-selected text-selected-foreground" : "hover:bg-subtle",
                  )}
                >
                  {columns.map((column, index) => (
                    <div
                      key={column}
                      role="gridcell"
                      data-column={index}
                      tabIndex={rowTabStop?.column === index ? 0 : -1}
                      className={cn(cellClass(column), index === 0 && "relative")}
                    >
                      {isSelected && index === 0 && (
                        // The selected row's mark beyond its colour: a bar at its start, set in
                        // from the card's edge so it never blends with its border.
                        <span
                          data-selected-marker=""
                          aria-hidden
                          className="absolute inset-y-1.5 -start-3 w-1 rounded-full bg-primary"
                        />
                      )}
                      {value(row, column)}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
          <div role="rowgroup">
            <div
              role="row"
              data-row={TOTALS_ROW}
              aria-level={1}
              tabIndex={footerTabStop?.column === null ? 0 : -1}
              className={cn(
                tracks,
                "border-t bg-muted text-small font-semibold focus-visible:-outline-offset-2",
              )}
            >
              {columns.map((column, index) => {
                const cellProps = {
                  "data-column": index,
                  tabIndex: footerTabStop?.column === index ? 0 : -1,
                  // On a card the count and the total share a line; the empty cells between them keep a
                  // little room, for the focus ring the keys bring there.
                  className: cn(
                    "min-w-0 py-3 focus-visible:-outline-offset-2",
                    index === 0 ? "@max-2xl:flex-1" : "@max-2xl:min-w-4",
                    NUMERIC.has(column) && "whitespace-nowrap tabular-nums @2xl:text-end",
                  ),
                };
                if (index === 0) {
                  return (
                    <div key={column} role="rowheader" {...cellProps}>
                      {format.list(
                        [
                          t("people", { count: headcount.people }),
                          ...(headcount.openRoles > 0
                            ? [t("openRoles", { count: headcount.openRoles })]
                            : []),
                        ],
                        { type: "conjunction" },
                      )}
                    </div>
                  );
                }
                return (
                  <div key={column} role="gridcell" {...cellProps}>
                    {column === "effectiveHours" && (
                      <>
                        {hours(totals.effectiveHours)}
                        <HoursUnit unit={t("hoursUnit")} />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
