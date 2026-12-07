"use client";

import {
  GripVerticalIcon,
  SearchIcon,
  UserIcon,
  UserCheckIcon,
  UserRoundSearchIcon,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { useStore } from "zustand";

import { useScenarioStore } from "@/components/scenario/scenario-editor";
import { useDragState, useTeamDrag } from "@/components/team-drag/team-drag";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/ui/state-panel";
import { Select } from "@/components/ui/select";
import {
  type BenchFilter,
  type BenchGroup,
  type BenchPerson,
  benchGroups,
} from "@/lib/bench/bench";
import type { Week } from "@/lib/calendar/calendar";
import { utcDay } from "@/lib/calendar/utc-day";
import { plainSpaces } from "@/lib/format/plain-spaces";
import { type WeekLoad, scenarioWeeks, weeklyLoad } from "@/lib/load/weekly-load";
import type { Dragged } from "@/lib/scenarios/drop-action";
import { cn } from "@/lib/utils";

import { benchSlot } from "./bench-slot";
import { WeekBars, WeekStrip } from "./week-strip";

const FIELD =
  "h-8 w-full min-w-0 rounded-md border border-input bg-background px-2 text-body placeholder:text-muted-foreground";

const NO_FILTER: BenchFilter = { query: "", categoryId: null };

/** How long the count waits for typing to stop before a screen reader hears it. */
const SETTLE_MS = 500;

/** `value`, once it has stopped changing for `ms`. */
function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/**
 * The bench (docs/glossary.md): the organization's active people by category, how busy each is
 * today and whether the team already has them, with a search and a category filter. It holds no
 * money, so everyone sees it. People not on the team yet, and an open role of each category, can
 * be dragged into it; "Add to team…" lists them for the keyboard.
 */
export function Bench({
  day,
}: {
  /** The day occupancy was measured on, `YYYY-MM-DD`: the one the page loaded it for. */
  day: string;
}) {
  const t = useTranslations("Bench");
  const format = useFormatter();
  const store = useScenarioStore();
  const basis = useStore(store, (state) => state.basis);
  const team = useStore(store, (state) => state.history.team);
  const [filter, setFilter] = useState(NO_FILTER);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchId = useId();
  const categoryId = useId();

  const groups = benchGroups(basis, team, filter);
  // Recalculated on every change: the weeks follow the team (docs/domain.md, "Where it shows").
  const weeks = scenarioWeeks(team, basis.project.plannedPeriod);
  const loads = weeklyLoad({
    projectId: basis.project.id,
    team,
    commitments: basis.commitments,
    weeks,
  });
  const count = groups.reduce((sum, group) => sum + group.people.length, 0);
  const announced = useSettled(count, SETTLE_MS);
  const searching = filter.query.trim() !== "";
  const filtered = searching || filter.categoryId !== null;

  const clear = () => {
    setFilter(NO_FILTER);
    // The button goes away with the empty list, so the focus goes back to the search.
    searchRef.current?.focus();
  };

  return (
    <div className="flex flex-col gap-3">
      {/*
        Docked under the team, only this row peeks out: the title, the filters and "Add to team…"
        on one line that never wraps, so the fields give way first. The notes come below it.
      */}
      <div className="flex flex-col gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <h2 className="shrink-0 text-body font-semibold">{t("title")}</h2>
          <label htmlFor={searchId} className="sr-only">
            {t("search")}
          </label>
          <div className="relative max-w-56 min-w-20 flex-1">
            <SearchIcon
              aria-hidden
              className="pointer-events-none absolute top-2 left-2 size-4 text-muted-foreground"
            />
            <input
              ref={searchRef}
              id={searchId}
              type="search"
              value={filter.query}
              placeholder={t("search")}
              onChange={(event) => setFilter({ ...filter, query: event.target.value })}
              className={cn(FIELD, "ps-8")}
            />
          </div>
          <label htmlFor={categoryId} className="sr-only">
            {t("category")}
          </label>
          <Select
            id={categoryId}
            value={filter.categoryId ?? ""}
            size="sm"
            className="max-w-52 min-w-20 flex-1"
            onChange={(event) => setFilter({ ...filter, categoryId: event.target.value || null })}
          >
            <option value="">{t("allCategories")}</option>
            {basis.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          {/*
          The number of people the filter leaves follows each keystroke on screen; a screen reader
          hears it once typing stops, not once per letter.
        */}
          <p aria-hidden className="shrink-0 text-caption whitespace-nowrap text-muted-foreground">
            {t("count", { count })}
          </p>
          {/* "Add to team…" lands here, at the row's end, from the team's views (bench-slot.ts). */}
          <div ref={benchSlot} data-bench-actions="" className="ms-auto shrink-0 empty:hidden" />
        </div>
        <p role="status" className="sr-only">
          {t("count", { count: announced })}
        </p>
        {/*
          A scenario may take place months from now: occupancy is today's, and only what the
          organization's chosen scenarios register (docs/plan.md, "Load is what Squadio knows").
        */}
        <p className="text-caption text-muted-foreground">
          {t("occupancyNote", {
            day: plainSpaces(format.dateTime(utcDay(day), { dateStyle: "long", timeZone: "UTC" })),
          })}
        </p>
        {weeks.length > 0 && (
          <p className="-mt-1 text-caption text-muted-foreground">{t("weeklyNote")}</p>
        )}
      </div>

      {/*
        Open roles can still be offered when no person is listed. A category with nobody in it,
        chosen without a search, says so in its heading.
      */}
      {count === 0 && searching && (
        <StatePanel
          scene="search"
          size="compact"
          title={t("empty", { query: filter.query.trim() })}
          text={filter.categoryId === null ? t("emptyHint") : t("emptyHintCategory")}
          level={3}
          actions={
            <Button variant="outline" size="xs" onClick={clear}>
              {t("clear")}
            </Button>
          }
        />
      )}
      {count === 0 && !filtered && <p className="text-body">{t("none")}</p>}
      {/* E-05: one row per category, its cards as wide as the tree's, wrapping, never scrolling. */}
      <div className="flex flex-col gap-4">
        {groups.map((group) => (
          <div key={group.category.id} className="min-w-0">
            <h3 className="mb-2 flex items-baseline gap-2 text-small font-semibold">
              <span>{group.category.name}</span>
              {/* A bare number says nothing to a screen reader: it hears "3 people". */}
              <span aria-hidden className="text-caption font-normal text-muted-foreground">
                {format.number(group.people.length)}
              </span>
              <span className="sr-only">{t("count", { count: group.people.length })}</span>
            </h3>
            <ul className="flex flex-wrap gap-4">
              {group.openRole && <OpenRoleCard category={group.category} />}
              {group.people.map((person) => (
                <BenchCard
                  key={person.id}
                  person={person}
                  category={group.category.name}
                  weeks={weeks}
                  loads={loads.get(person.id)}
                  day={day}
                />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function BenchCard({
  person,
  category,
  weeks,
  loads,
  day,
}: {
  person: BenchPerson;
  category: string;
  /** The weeks of the scenario on the page; none without a team or a planned period. */
  weeks: readonly Week[];
  loads: readonly WeekLoad[] | undefined;
  day: string;
}) {
  const t = useTranslations("Bench");
  const format = useFormatter();
  const percent = format.number(person.occupancy / 100, { style: "percent" });
  const over = person.occupancy > 100;
  const Icon = person.onTeam ? UserCheckIcon : UserIcon;
  const title = (
    <>
      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <span className="truncate font-semibold">{person.name}</span>
    </>
  );
  const categoryRow = (
    <span className="h-6 truncate text-small leading-6 text-muted-foreground">{category}</span>
  );
  // The copy a drag carries has the bars to look at, not the button that lists the weeks.
  const lastRow = (copy: boolean) => (
    // A div: the weeks bring a paragraph and a list, which no span may hold.
    <div className="mt-auto flex h-6 items-end justify-between gap-3">
      {weeks.length > 0 &&
        (copy ? (
          <span className="flex h-6 items-end gap-0.5">
            <WeekBars weeks={weeks} loads={loads} day={day} />
          </span>
        ) : (
          <WeekStrip name={person.name} weeks={weeks} loads={loads} day={day} />
        ))}
      {/* Today's occupancy in words; on the team, that it is (E-05). */}
      {person.onTeam ? (
        <span className="ms-auto text-caption font-medium whitespace-nowrap text-muted-foreground">
          {t("onTeam")}
        </span>
      ) : (
        <span
          aria-hidden
          className={cn(
            "ms-auto text-caption whitespace-nowrap tabular-nums",
            over ? "font-semibold text-brand-text" : "font-medium text-muted-foreground",
          )}
        >
          {t("today", { percent })}
        </span>
      )}
    </div>
  );

  return (
    <DraggableCard
      dragged={{ kind: "person", personId: person.id }}
      preview={
        <CardCopy title={title}>
          {categoryRow}
          {lastRow(true)}
        </CardCopy>
      }
      // A person can be on a scenario only once (docs/domain.md, "Changes").
      canDrag={!person.onTeam}
      data-bench-person={person.id}
      title={title}
    >
      {categoryRow}
      {lastRow(false)}
      {/* What the card has no room for, a screen reader still hears. */}
      <span className="sr-only">
        {t("occupancy", { percent })}
        {over && (
          <>
            , <span>{t("overAllocated")}</span>
          </>
        )}
        {", "}
        {t("weeklyHours", { hours: format.number(person.weeklyHours) })}
      </span>
    </DraggableCard>
  );
}

/**
 * An open role of the group's category: dashed, as on the canvas. It joins the team with Config's
 * weekly hours, as often as it is dropped.
 */
function OpenRoleCard({ category }: { category: BenchGroup["category"] }) {
  const t = useTranslations("Bench");
  const format = useFormatter();
  const store = useScenarioStore();
  const weeklyHours = useStore(store, (state) => state.basis.defaultWeeklyHours);

  const title = (
    <>
      <UserRoundSearchIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      {/* The group's heading shows the category; a screen reader hears it with the card. */}
      <span aria-hidden className="truncate font-semibold">
        {t("openRole")}
      </span>
      <span className="sr-only">{t("openRoleOf", { category: category.name })}</span>
    </>
  );
  const rows = (
    <>
      <span aria-hidden className="h-6 truncate text-small leading-6 text-muted-foreground">
        {category.name}
      </span>
      <span className="mt-auto text-caption text-muted-foreground">
        {t("weeklyHours", { hours: format.number(weeklyHours) })}
      </span>
    </>
  );

  return (
    <DraggableCard
      dragged={{ kind: "openRole", categoryId: category.id }}
      preview={
        <CardCopy title={title} className={OPEN_ROLE}>
          {rows}
        </CardCopy>
      }
      canDrag
      data-bench-open-role={category.id}
      className={OPEN_ROLE}
      title={title}
    >
      {rows}
    </DraggableCard>
  );
}

/** E-05: the tree card's silhouette, 15 by 7 rem, three rows in the same place. */
const CARD = "relative flex h-28 w-60 flex-col rounded-lg border bg-card px-4 py-3 text-body";
const OPEN_ROLE = "border-dashed border-muted-foreground shadow-none";

/** E-06: what follows the pointer while a card is dragged, its rows lifted off the bench. */
function CardCopy({
  title,
  className,
  children,
}: {
  title: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn(CARD, className, "shadow-lg")}>
      <span className="flex h-6 min-w-0 items-center gap-1.5">{title}</span>
      {children}
    </div>
  );
}

/** Tells one dragged thing from another of the same kind. */
const dragKey = (dragged: Dragged) =>
  dragged.kind === "person"
    ? dragged.personId
    : dragged.kind === "openRole"
      ? dragged.categoryId
      : dragged.id;

/**
 * A bench card the team takes drops of (ADR 0008, point 1). A mouse drags the whole card; a finger
 * drags the grip, so the bench still scrolls. The keyboard's way in is "Add to team…".
 */
function DraggableCard({
  dragged,
  preview,
  canDrag,
  className,
  title,
  children,
  ...data
}: {
  dragged: Extract<Dragged, { kind: "person" | "openRole" }>;
  /** The copy of the card that follows the pointer (E-06). */
  preview: ReactNode;
  canDrag: boolean;
  className?: string;
  /** The first row, which the grip ends: what it holds stops before the grip. */
  title: ReactNode;
  /** The rows below it. */
  children: ReactNode;
} & Record<`data-${string}`, string>) {
  const drag = useTeamDrag();
  const state = useDragState();
  const draggable = drag.enabled && canDrag;
  const dragging =
    state.dragged?.kind === dragged.kind && dragKey(state.dragged) === dragKey(dragged);

  return (
    <li
      {...data}
      onPointerDown={
        draggable
          ? (event) => {
              const onGrip =
                event.target instanceof Element && event.target.closest("[data-drag-grip]");
              if (event.pointerType !== "mouse" && !onGrip) return;
              // A button on the card, such as the one showing the weeks, is clicked, not dragged;
              // the list of weeks it opens is pressed and scrolled.
              if (event.target instanceof Element && event.target.closest("button, [data-no-drag]"))
                return;
              drag.start(event, dragged, preview);
            }
          : undefined
      }
      data-drag-gap={dragging ? "" : undefined}
      className={cn(
        CARD,
        "shadow-sm",
        className,
        draggable && "cursor-grab select-none",
        // E-06: the card goes with the pointer; its place keeps its size, dashed and empty.
        dragging &&
          "border-2 border-dashed border-muted-foreground bg-transparent shadow-none [&>*]:invisible",
      )}
    >
      <span className="flex h-6 min-w-0 items-center gap-1.5">
        {title}
        {draggable && (
          <span
            aria-hidden
            data-drag-grip=""
            // At the end of the name's row, as on the tree card, in the row so the name stops
            // before it.
            className="ms-auto -me-2 flex size-6 shrink-0 touch-none items-center justify-center text-muted-foreground"
          >
            <GripVerticalIcon className="size-4" />
          </span>
        )}
      </span>
      {children}
    </li>
  );
}
