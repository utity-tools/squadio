"use client";

import { cn } from "@/lib/utils";
import { MinusIcon, PencilIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Fragment, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Doc } from "./doc";
import { type Figures, useFigures } from "./figures";

const useSay = () => useTranslations("DesignSystem.samples.compare");
type Say = ReturnType<typeof useSay>;

// ---------------------------------------------------------------- compare

const plansOf = (t: Say, f: Figures) =>
  [
    {
      name: "Plan A",
      chip: <Chip tone="chosen">{t("chosen")}</Chip>,
      rate: f.rate(64.5),
      margin: f.margin(38000, 31.7),
      status: <Chip tone="ok">{t("onTarget")}</Chip>,
      diff: null,
      better: null,
      choose: false,
    },
    {
      name: "Plan B",
      chip: <Chip tone="draft">{t("draft")}</Chip>,
      rate: f.rate(58.1),
      margin: f.margin(29400, 24.5),
      status: <Chip tone="warn">{t("tight")}</Chip>,
      diff: f.rateChange(-6.4),
      better: false,
      choose: true,
    },
    {
      name: "Plan C",
      chip: <Chip tone="alternative">{t("alternative")}</Chip>,
      rate: f.rate(65.3),
      margin: f.margin(39200, 32.7),
      status: <Chip tone="ok">{t("onTarget")}</Chip>,
      diff: f.rateChange(0.8),
      better: true,
      choose: true,
    },
  ] as const;

type Value = readonly [value: string, diff?: string];

type Line = { label: string; values: readonly Value[] };

const groupsOf = (t: Say, f: Figures): readonly { title: string; lines: readonly Line[] }[] => [
  {
    title: t("result"),
    lines: [
      { label: t("revenue"), values: [[f.euros(120000)], [f.euros(120000)], [f.euros(120000)]] },
      {
        label: t("staffCost"),
        values: [
          [f.euros(68000)],
          [f.euros(76600), f.change(8600)],
          [f.euros(66800), f.change(-1200)],
        ],
      },
      { label: t("extraCosts"), values: [[f.euros(4000)], [f.euros(4000)], [f.euros(4000)]] },
      {
        label: t("netMargin"),
        values: [
          [f.margin(38000, 31.7)],
          [f.margin(29400, 24.5), f.change(-8600)],
          [f.margin(39200, 32.7), f.change(1200)],
        ],
      },
    ],
  },
  {
    title: t("hours"),
    lines: [
      {
        label: t("effectiveHours"),
        values: [
          [f.hours(1860)],
          [f.hours(2065), f.hoursChange(205)],
          [f.hours(1837), f.hoursChange(-23)],
        ],
      },
      { label: t("openRoles"), values: [["1"], ["0", "−1"], ["1"]] },
    ],
  },
];

type Seat = "same" | "enters" | "leaves" | "changes" | "absent";

const CREW: readonly {
  who: string;
  seats: readonly (readonly [Seat, readonly [string, number] | null])[];
}[] = [
  {
    who: "Lucía Ferrer",
    seats: [
      ["same", ["PM", 50]],
      ["same", ["PM", 50]],
      ["same", ["PM", 50]],
    ],
  },
  {
    who: "Marc Oliva",
    seats: [
      ["same", ["Senior", 100]],
      ["changes", ["Senior", 60]],
      ["same", ["Senior", 100]],
    ],
  },
  {
    who: "Inés Prado",
    seats: [
      ["absent", null],
      ["enters", ["Senior", 60]],
      ["absent", null],
    ],
  },
  {
    who: "Pau Vidal",
    seats: [
      ["same", ["Junior", 100]],
      ["leaves", null],
      ["changes", ["Junior", 80]],
    ],
  },
];

const seatsOf = (t: Say) =>
  ({
    enters: [PlusIcon, t("joins")],
    leaves: [MinusIcon, t("leaves")],
    changes: [PencilIcon, t("changes")],
  }) as const;

const varies = (line: Line) => line.values.some(([, diff]) => diff);

/** The first column names the line; the rest, one per scenario, all as wide. */
const GRID = "grid grid-cols-[minmax(9rem,1fr)_repeat(3,minmax(10rem,1fr))]";

const LEAD = "sticky start-0 z-raised bg-card px-4 py-3";

export function CompareScreen() {
  const t = useSay();
  const f = useFigures();
  const [all, setAll] = useState(false);
  const same = groupsOf(t, f)
    .flatMap(({ lines }) => lines)
    .filter((line) => !varies(line)).length;
  return (
    <Doc id="compare">
      <div className="flex flex-wrap items-center gap-4">
        <Segmented
          aria-label={t("lines")}
          value={all ? "all" : "diff"}
          onValueChange={(value) => setAll(value === "all")}
        >
          <SegmentedItem value="diff">{t("onlyWhatChanges")}</SegmentedItem>
          <SegmentedItem value="all">{t("all")}</SegmentedItem>
        </Segmented>
        <p className="text-small text-muted-foreground">
          {all ? t("allTheLines") : t("equalLinesFolded", { same })}
        </p>
      </div>
      <div
        className="overflow-x-auto rounded-lg border bg-card"
        tabIndex={0}
        role="region"
        aria-label={t("comparison")}
      >
        <div className="min-w-176">
          <div className={cn(GRID, "border-b")}>
            <div className={LEAD} />
            {plansOf(t, f).map(
              ({ name, chip, rate, margin, status, diff, better, choose }, index) => (
                <div
                  key={name}
                  className={cn("flex flex-col gap-2 border-s p-4", index === 0 && "bg-subtle")}
                >
                  <p className="text-caption text-muted-foreground">
                    {index === 0 ? t("reference") : t("againstPlanA")}
                  </p>
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="text-heading font-semibold">{name}</span>
                    {chip}
                  </p>
                  <p className="text-title font-semibold whitespace-nowrap tabular-nums">{rate}</p>
                  <p className="flex flex-col items-start gap-2 text-small text-muted-foreground tabular-nums">
                    <span className="whitespace-nowrap">{margin}</span>
                    {status}
                  </p>
                  <p
                    className={cn(
                      "min-h-5 text-small whitespace-nowrap tabular-nums",
                      better ? "text-status-ok-text" : "text-status-bad-text",
                    )}
                  >
                    {diff}
                  </p>
                  {/* A column that can be chosen still opens its scenario (ADR 0017, 2026-12-03). */}
                  <div className="flex flex-wrap gap-2">
                    {choose && <Button size="sm">{t("choose")}</Button>}
                    <Button size="sm" variant="outline">
                      {t("open")}
                    </Button>
                  </div>
                </div>
              ),
            )}
          </div>
          {groupsOf(t, f).map(({ title, lines }) => (
            <Fragment key={title}>
              <p className="border-b bg-muted px-4 py-2 text-small font-semibold">{title}</p>
              {lines
                .filter((line) => all || varies(line))
                .map(({ label, values }) => (
                  <div key={label} className={cn(GRID, "border-b text-small")}>
                    <div className={LEAD}>{label}</div>
                    {values.map(([value, diff], index) => (
                      <div
                        key={plansOf(t, f)[index]?.name}
                        className={cn(
                          "flex flex-col border-s px-4 py-3 tabular-nums",
                          index === 0 && "bg-subtle",
                        )}
                      >
                        <span className={cn("whitespace-nowrap", diff && "font-semibold")}>
                          {value}
                        </span>
                        {diff && (
                          <span className="whitespace-nowrap text-muted-foreground">{diff}</span>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
            </Fragment>
          ))}
          <p className="border-b bg-muted px-4 py-2 text-small font-semibold">{t("people")}</p>
          {CREW.filter(({ seats }) => all || seats.some(([kind]) => kind in seatsOf(t))).map(
            ({ who, seats }) => (
              <div key={who} className={cn(GRID, "border-b text-small last:border-b-0")}>
                <div className={LEAD}>{who}</div>
                {seats.map(([kind, seat], index) => {
                  const mark =
                    kind in seatsOf(t)
                      ? seatsOf(t)[kind as keyof ReturnType<typeof seatsOf>]
                      : null;
                  const Icon = mark?.[0];
                  return (
                    <div
                      key={plansOf(t, f)[index]?.name}
                      className={cn(
                        "flex flex-col gap-1 border-s px-4 py-3",
                        index === 0 && "bg-subtle",
                      )}
                    >
                      {mark && (
                        <span className="flex items-center gap-1.5 font-semibold">
                          {Icon && <Icon aria-hidden className="size-4" />}
                          {mark[1]}
                        </span>
                      )}
                      <span className="text-muted-foreground">
                        {seat
                          ? `${seat[0]} · ${f.percent(seat[1])}`
                          : kind === "leaves"
                            ? t("wasInPlanA")
                            : t("notThere")}
                      </span>
                    </div>
                  );
                })}
              </div>
            ),
          )}
        </div>
      </div>
    </Doc>
  );
}
