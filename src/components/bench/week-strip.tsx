"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

import { useLoadLabel } from "@/components/format/load-label";
import type { Week } from "@/lib/calendar/calendar";
import { utcDay } from "@/lib/calendar/utc-day";
import { plainSpaces } from "@/lib/format/plain-spaces";
import { stripWindow } from "@/lib/bench/strip";
import { type LoadFigure, type WeekLoad, loadFigure } from "@/lib/load/weekly-load";
import { cn } from "@/lib/utils";

/**
 * A person's load over the weeks of the scenario on the page (docs/domain.md, "Where it shows"): a
 * sentence that sums it up, a strip of weeks for the eye and, on demand, the list of weeks with
 * their load, which is what a screen reader reads. It holds no money, so everyone sees it.
 */
export function WeekStrip({
  name,
  weeks,
  loads,
  day,
}: {
  /** The person's, to name the list. */
  name: string;
  /** Today, `YYYY-MM-DD`: the bars start at its week when the scenario has it. */
  day: string;
  weeks: readonly Week[];
  /** One per week; none when nothing registered loads the person in these weeks. */
  loads: readonly WeekLoad[] | undefined;
}) {
  const t = useTranslations("Bench");
  const format = useFormatter();
  const label = useLoadLabel();
  const [open, setOpen] = useState(false);
  const listId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const strip = useRef<HTMLDivElement>(null);

  // A press anywhere else closes the list, as the focus leaving it does: a browser that does not
  // focus a pressed button would not tell it otherwise.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && strip.current?.contains(event.target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const figures = weekFigures(weeks, loads);
  const overWeeks = figures.filter((figure) => figure?.over).length;
  const peak = figures.reduce<LoadFigure | null>(
    (busiest, figure) =>
      figure && (!busiest || figure.percent > busiest.percent) ? figure : busiest,
    null,
  );

  return (
    <>
      {/* The card has room for twelve bars, not for a sentence: a screen reader hears it. */}
      <p className="sr-only">
        {overWeeks > 0
          ? t("weeksOver", { count: overWeeks })
          : loads && peak
            ? t("weekPeak", { percent: label(peak) })
            : t("noLoad")}
      </p>
      {/*
        E-05: the bars are the button that lists every week, over the card. Escape closes the list
        from either and gives the focus back to the bars; so does the focus leaving both. The bench
        docked under the team stays up while the list is open (bench-dock.tsx).
      */}
      <div
        ref={strip}
        className="contents"
        data-weeks-open={open || undefined}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !open) return;
          // Used: the docked bench folds on the next one.
          event.preventDefault();
          setOpen(false);
          toggle.current?.focus();
        }}
        onBlur={(event) => {
          if (event.relatedTarget instanceof Node && strip.current?.contains(event.relatedTarget))
            return;
          setOpen(false);
        }}
      >
        <button
          ref={toggle}
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen(!open)}
          className="flex h-6 items-end gap-0.5 rounded-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <span className="sr-only">
            {open ? t("hideWeeks") : t("showWeeks")} {t("weeksFor", { name })}
          </span>
          <WeekBars weeks={weeks} loads={loads} day={day} />
        </button>
        {open && (
          <ol
            id={listId}
            aria-label={t("weeksOf", { name })}
            // It scrolls past a few weeks: the keyboard reaches it. Pressed or scrolled, it does not
            // drag the card (bench.tsx).
            tabIndex={0}
            data-no-drag=""
            // Over the card and the ones below it, so the card keeps its size.
            className="absolute inset-x-0 top-full z-raised mt-1 flex max-h-64 flex-col overflow-y-auto rounded-md border bg-popover px-3 py-2 text-caption text-popover-foreground shadow-md"
          >
            {weeks.map((week, index) => {
              const figure = figures[index];
              return (
                <li key={week.start} className="flex items-center justify-between gap-2">
                  <span>
                    {t("week", {
                      day: plainSpaces(
                        format.dateTime(utcDay(week.start), {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "UTC",
                        }),
                      ),
                    })}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 whitespace-nowrap tabular-nums",
                      figure?.over && "font-medium",
                    )}
                  >
                    {figure?.over && (
                      <TriangleAlertIcon aria-hidden className="size-3 text-brand-text" />
                    )}
                    {figure ? label(figure) : t("noWorkingDays")}
                    {figure?.over && <span className="sr-only">, {t("overWeek")}</span>}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </>
  );
}

/** Each week's load as a share of it, null for a week with no working days. */
function weekFigures(weeks: readonly Week[], loads: readonly WeekLoad[] | undefined) {
  return weeks.map((week, index) => loadFigure(loads?.[index]?.units ?? 0, week.workingDays));
}

/**
 * Twelve of the weeks as bars, from the one holding today (`stripWindow`), for the eye only: in
 * the strip's button, and in the copy a drag carries (E-05, E-06).
 */
export function WeekBars({
  weeks,
  loads,
  day,
}: {
  weeks: readonly Week[];
  loads: readonly WeekLoad[] | undefined;
  /** Today, `YYYY-MM-DD`. */
  day: string;
}) {
  const { from, to } = stripWindow(weeks, day);
  return weekFigures(weeks, loads)
    .slice(from, to)
    .map((figure, index) => (
      <span
        key={weeks[from + index]?.start}
        aria-hidden
        data-week-bar={weeks[from + index]?.start}
        className="flex h-6 w-1.5 items-end overflow-hidden rounded-xs bg-muted"
      >
        {figure && figure.percent > 0 && (
          // Free in grey, busy in light blue, over 100% in intense blue: never red (E-05).
          <span
            className={cn("w-full", figure.over ? "bg-brand-solid" : "bg-brand/45")}
            style={{ height: `${Math.min(figure.percent, 100)}%` }}
          />
        )}
      </span>
    ));
}
