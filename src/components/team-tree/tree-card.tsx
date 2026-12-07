"use client";

import { TriangleAlertIcon, UserIcon, UserRoundSearchIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type CSSProperties, Fragment } from "react";

import { useDayRange } from "@/components/format/use-day-range";
import { useOverAllocationDetail } from "@/components/team-views/over-allocation";
import { useOutsidePeriodDetail } from "@/components/team-views/period-flags";
import { NODE_HEIGHT, NODE_WIDTH } from "@/lib/layout/compact-layout";
import type { AssignmentCard } from "@/lib/team-tree/cards";
import { cn } from "@/lib/utils";

/** The card's size in rem, as the layout places it: it grows with the reader's font. */
export const TREE_CARD_SIZE: CSSProperties = {
  width: `${NODE_WIDTH}rem`,
  height: `${NODE_HEIGHT}rem`,
};

/**
 * How a card looks on the canvas: an open role, on the selected path, selected, a drop target, a
 * place a drag cannot go, or the gap a dragged card leaves.
 */
export type TreeCardLook = {
  openRole?: boolean;
  onPath?: boolean;
  selected?: boolean;
  dropTarget?: boolean;
  blocked?: boolean;
  gap?: boolean;
};

/** E-04: four rows of 1.5 rem, always in the same place, in a card of 15 by 8 rem. */
export function treeCardClassName({
  openRole = false,
  onPath = false,
  selected = false,
  dropTarget = false,
  blocked = false,
  gap = false,
}: TreeCardLook): string {
  return cn(
    "flex flex-col items-start rounded-lg border bg-card px-4 py-3 text-left text-card-foreground shadow-sm",
    openRole && "border-2 border-dashed border-muted-foreground",
    onPath && "border-foreground",
    selected && "border-2 bg-accent text-accent-foreground",
    // E-06: where it would drop fills; where it cannot go is dashed and muted.
    dropTarget && "border-2 border-brand-solid bg-selected text-selected-foreground",
    blocked && "border-dashed bg-muted shadow-none",
    // E-06: the card goes with the pointer; its place keeps its size, dashed and empty.
    gap &&
      "border-2 border-dashed border-muted-foreground bg-transparent shadow-none [&>*]:invisible",
  );
}

/** E-06: what follows the pointer while a card is dragged, its rows lifted off the canvas. */
export function TreeCardCopy({ card }: { card: AssignmentCard }) {
  const text = useTreeCardText(card);
  return (
    <div
      style={TREE_CARD_SIZE}
      className={cn(treeCardClassName({ openRole: card.person === null }), "shadow-lg")}
    >
      <TreeCardRows card={card} text={text} editing={false} />
    </div>
  );
}

export type TreeCardText = ReturnType<typeof useTreeCardText>;

/** What a card says, for its rows and its tooltip. */
export function useTreeCardText(card: AssignmentCard) {
  const t = useTranslations("TeamTree");
  const format = useFormatter();
  const dayRange = useDayRange();
  const outsideDetail = useOutsidePeriodDetail();
  const tPeriod = useTranslations("PlannedPeriod");
  const overDetail = useOverAllocationDetail();
  const tOver = useTranslations("OverAllocation");
  const hours = (value: number) => format.number(value, { maximumFractionDigits: 2 });
  return {
    hours,
    person: card.person ?? t("openRole"),
    allocation: format.number(card.allocation / 100, { style: "percent" }),
    weekly: t("weeklyHours", { hours: hours(card.allocatedWeeklyHours) }),
    dates: card.dates && dayRange(card.dates.start, card.dates.end),
    effective: t("effectiveHours", { hours: hours(card.effectiveHours) }),
    /** In this order: the first takes the share's place, the rest are counted. */
    notices: [
      card.missingRate && { key: "missing-rate", flag: t("missingRate"), detail: null },
      card.outsidePeriod && {
        key: "outside-period",
        flag: tPeriod("outside"),
        detail: outsideDetail(card.outsidePeriod),
      },
      card.overAllocated && {
        key: "over-allocated",
        flag: tOver("flag"),
        detail: overDetail(card.overAllocated),
      },
    ].filter((notice) => !!notice),
  };
}

/**
 * A tree card's four rows: role, person, category and figures. A notice takes the share's place,
 * so the card never grows; what has no room is read by screen readers and shown in the tooltip.
 */
export function TreeCardRows({
  card,
  text,
  editing,
}: {
  card: AssignmentCard;
  text: TreeCardText;
  /** Leaves room for the grip and the menu, at the end of the role's row. */
  editing: boolean;
}) {
  const t = useTranslations("TeamTree");
  const { hours, person, allocation, weekly, dates, effective, notices } = text;
  const PersonIcon = card.person ? UserIcon : UserRoundSearchIcon;

  return (
    <>
      <span
        data-card-row="role"
        // Room for the grip and the menu, at the row's end.
        className={cn("flex h-6 w-full items-center", editing && "pe-12")}
      >
        <span className="truncate text-body font-semibold">{card.title}</span>
      </span>
      <Pause />
      <span data-card-row="person" className="flex h-6 w-full items-center gap-1.5 text-small">
        <PersonIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate">{person}</span>
      </span>
      <Pause />
      <span
        data-card-row="category"
        className="h-6 w-full truncate text-small leading-6 text-muted-foreground"
      >
        {card.category}
      </span>
      <Pause />
      <span
        data-card-row="figures"
        className="mt-auto flex h-6 w-full items-center justify-between gap-2 text-caption"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {notices.map(({ key, flag, detail }, index) => (
            <Fragment key={key}>
              <span
                {...{ [`data-${key}`]: "" }}
                className={cn(
                  "flex min-w-0 items-center gap-1 font-medium text-status-warn-text",
                  // Only the first fits: the others are counted, and given in the tooltip.
                  index > 0 && "sr-only",
                )}
              >
                <TriangleAlertIcon aria-hidden className="size-3 shrink-0 text-status-warn" />
                <span className="truncate">{flag}</span>
              </span>
              <Pause />
              {detail && (
                <>
                  {/* The card has no room for it: the tooltip shows it. */}
                  <span className="sr-only">{detail}</span>
                  <Pause />
                </>
              )}
            </Fragment>
          ))}
          {notices.length > 1 && (
            <span aria-hidden className="shrink-0 font-medium text-status-warn-text">
              {t("moreNotices", { count: notices.length - 1 })}
            </span>
          )}
          {/* A notice takes the share's place: the card never grows (E-04). */}
          <span
            className={cn(
              "whitespace-nowrap text-muted-foreground tabular-nums",
              notices.length > 0 && "sr-only",
            )}
          >
            {allocation}
          </span>
          {/* No room on the card: the tooltip and screen readers have them. */}
          <Pause />
          <span className="sr-only">{weekly}</span>
          {dates && (
            <>
              <Pause />
              <span className="sr-only">{dates}</span>
            </>
          )}
        </span>
        <Pause />
        <span className="shrink-0 font-semibold whitespace-nowrap tabular-nums">
          <span aria-hidden>{t("hours", { hours: hours(card.effectiveHours) })}</span>
          <span className="sr-only">{effective}</span>
        </span>
      </span>
    </>
  );
}

/** Separates the lines of a card for screen readers, which read it as one name. */
export function Pause() {
  return <span className="sr-only">, </span>;
}
