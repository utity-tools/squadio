"use client";

import {
  BookmarkIcon,
  CheckIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  FilePenLineIcon,
  FolderIcon,
  GitBranchIcon,
  HistoryIcon,
  LockIcon,
  PencilIcon,
  SearchIcon,
  Trash2Icon,
  TriangleAlertIcon,
  UploadIcon,
  UserIcon,
  UserRoundSearchIcon,
  XIcon,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { useSummaryFormat } from "@/components/summary/summary-format";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  COLUMNS,
  CONTRAST,
  DURATIONS,
  RADII,
  SPACING,
  TYPE,
} from "@/lib/design-system/foundations";
import type { SectionId } from "@/lib/design-system/site-index";
import { cn } from "@/lib/utils";

import { Doc, Scroll } from "./doc";

function Code({ children }: { children: ReactNode }) {
  return <code className="font-mono text-caption whitespace-nowrap">{children}</code>;
}

function Grid({
  section,
  head,
  rows,
}: {
  section: SectionId;
  head: readonly string[];
  rows: readonly (readonly ReactNode[])[];
}) {
  const t = useTranslations("DesignSystem.sections");
  return (
    <Scroll label={t(`${section}.name`)}>
      <Table>
        <TableHeader>
          <tr>
            {head.map((name) => (
              <TableHead key={name}>{name}</TableHead>
            ))}
          </tr>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={index}>
              {row.map((cell, at) => (
                <TableCell key={at} className="min-w-24 last:min-w-40">
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Scroll>
  );
}

/** A measure in rem, as the reader's language writes numbers. */
function useRem() {
  const format = useFormatter();
  return (rem: number) => `${format.number(rem, { maximumFractionDigits: 4 })} rem`;
}

export function Spacing() {
  const t = useTranslations("DesignSystem.samples.foundations");
  const rem = useRem();
  return (
    <Doc id="spacing">
      <Grid
        section="spacing"
        head={[t("step.step"), t("step.size"), t("step.level"), t("step.use")]}
        rows={SPACING.map((step) => [
          <span key="r" className="font-semibold whitespace-nowrap">
            {rem(step.rem)}
          </span>,
          <span
            key="s"
            className="block h-4 rounded-xs bg-brand"
            style={{ width: `${step.rem}rem` }}
          />,
          t(`levels.${step.level}`),
          t(`spacing.${step.use}`),
        ])}
      />
    </Doc>
  );
}

const TEXT = {
  display: "text-display",
  page: "text-page",
  title: "text-title",
  heading: "text-heading",
  body: "text-body",
  small: "text-small",
  caption: "text-caption",
} as const;

export function Type() {
  const t = useTranslations("DesignSystem.samples.foundations");
  const format = useFormatter();
  const { euros } = useSummaryFormat();
  const rem = useRem();
  return (
    <Doc id="type">
      <div className="divide-y rounded-lg border">
        {TYPE.map(({ name, size, line, heading }) => (
          <div key={name} className="flex flex-col gap-1 px-4 py-3">
            <p className={cn(TEXT[name], heading && "font-heading font-semibold")}>
              {name} <span className="whitespace-nowrap tabular-nums">{euros(3_800_000)}</span>
            </p>
            <p className="text-small text-muted-foreground">
              {t(`type.${name}`)} · {size.map(rem).join(" – ")} / {format.number(line)}
            </p>
          </div>
        ))}
      </div>
    </Doc>
  );
}

export function Colour() {
  const t = useTranslations("DesignSystem.samples.foundations.colour");
  const format = useFormatter();
  const ratio = (value: number) => (
    <span className="whitespace-nowrap tabular-nums">
      {format.number(value, { maximumFractionDigits: 2 })}:1
    </span>
  );
  return (
    <Doc id="colour">
      <Grid
        section="colour"
        head={[t("pair"), t("use"), t("floor"), t("light"), t("dark")]}
        rows={CONTRAST.map(({ over, under, use, floor, light, dark }) => [
          <span key="p" className="flex items-center gap-3">
            <span
              aria-hidden
              className="grid size-6 shrink-0 place-items-center rounded-sm border"
              style={{ background: `var(--${under})` }}
            >
              <span className="size-3 rounded-full" style={{ background: `var(--${over})` }} />
            </span>
            <Code>
              {over} / {under}
            </Code>
          </span>,
          t(`uses.${use}`),
          ratio(floor),
          ratio(light),
          ratio(dark),
        ])}
      />
    </Doc>
  );
}

const CORNERS = { sm: "rounded-sm", md: "rounded-md", lg: "rounded-lg", xl: "rounded-xl" } as const;
const SHADOWS = { none: "", sm: "shadow-sm", md: "shadow-md", lg: "shadow-lg" } as const;

export function Surfaces() {
  const t = useTranslations("DesignSystem.samples.foundations");
  const rem = useRem();
  const card = (style: string, name: string, use: string) => (
    <div key={name} className={cn("border bg-card p-4", style)}>
      <p className="text-body font-semibold">{name}</p>
      <p className="text-small text-muted-foreground">{use}</p>
    </div>
  );
  return (
    <Doc id="surfaces">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {RADII.map((radius) =>
          card(
            CORNERS[radius.name],
            `${radius.name} · ${rem(radius.rem)}`,
            t(`radii.${radius.name}`),
          ),
        )}
        {(["none", "sm", "md", "lg"] as const).map((name) =>
          card(
            cn("rounded-lg", SHADOWS[name]),
            t(`shadows.${name}.name`),
            t(`shadows.${name}.use`),
          ),
        )}
      </div>
    </Doc>
  );
}

const ICONS = [
  ["edit", "PencilIcon", PencilIcon],
  ["draft", "FilePenLineIcon", FilePenLineIcon],
  ["warning", "TriangleAlertIcon", TriangleAlertIcon],
  ["error", "CircleAlertIcon", CircleAlertIcon],
  ["done", "CheckIcon", CheckIcon],
  ["chosen", "CircleCheckIcon", CircleCheckIcon],
  ["person", "UserIcon", UserIcon],
  ["open", "UserRoundSearchIcon", UserRoundSearchIcon],
  ["pending", "CircleDashedIcon", CircleDashedIcon],
  ["project", "FolderIcon", FolderIcon],
  ["alternative", "GitBranchIcon", GitBranchIcon],
  ["revision", "BookmarkIcon", BookmarkIcon],
  ["earlier", "HistoryIcon", HistoryIcon],
  ["noRates", "LockIcon", LockIcon],
  ["delete", "Trash2Icon", Trash2Icon],
  ["import", "UploadIcon", UploadIcon],
  ["close", "XIcon", XIcon],
  ["search", "SearchIcon", SearchIcon],
] as const;

export function Icons() {
  const t = useTranslations("DesignSystem.samples.foundations.icons");
  return (
    <Doc id="icons">
      <Grid
        section="icons"
        head={[t("concept"), t("icon"), t("name")]}
        rows={ICONS.map(([concept, name, Icon]) => [
          t(concept),
          <Icon key="i" aria-hidden className="size-4" />,
          <Code key="n">{name}</Code>,
        ])}
      />
    </Doc>
  );
}

export function Motion() {
  const t = useTranslations("DesignSystem.samples.foundations.motion");
  const [on, setOn] = useState(false);
  return (
    <Doc id="motion">
      <Button variant="outline" className="self-start" onClick={() => setOn(!on)}>
        {t("play")}
      </Button>
      {DURATIONS.map(({ name, ms }) => (
        <div key={name} className="flex flex-col gap-1">
          <p className="text-small text-muted-foreground">
            <Code>--duration-{name}</Code> · <span className="whitespace-nowrap">{ms} ms</span> ·{" "}
            {t(name)}
          </p>
          <div className="h-6 rounded-md bg-muted">
            <div
              className={cn(
                "h-6 rounded-md bg-brand-solid transition-[width] ease-snappy",
                on ? "w-full" : "w-1/6",
              )}
              style={{ transitionDuration: `var(--duration-${name})` }}
            />
          </div>
        </div>
      ))}
    </Doc>
  );
}

export function Layers() {
  const t = useTranslations("DesignSystem.samples.foundations.columns");
  const rem = useRem();
  return (
    <Doc id="layers">
      <Grid
        section="layers"
        head={[t("column"), t("width"), t("use")]}
        rows={COLUMNS.map((column) => [
          <Code key="c">{column.name}</Code>,
          <span key="w" className="whitespace-nowrap tabular-nums">
            {rem(column.rem)}
          </span>,
          t(column.name),
        ])}
      />
    </Doc>
  );
}

export function Words() {
  const t = useTranslations("DesignSystem.samples.foundations.words");
  const figures = useSummaryFormat();
  const figure = (text: string) => <span className="whitespace-nowrap tabular-nums">{text}</span>;
  return (
    <Doc id="words">
      <Grid
        section="words"
        head={[t("fact"), t("format"), t("rule")]}
        rows={[
          [t("amount"), figure(figures.euros(3_800_000)), t("amountRule")],
          [t("rate"), figure(figures.rate(6_450)), t("rateRule")],
          [t("percent"), figure(figures.percent(3_167)), t("percentRule")],
          [t("hours"), figure(figures.hours(1537.5)), t("hoursRule")],
          [t("missing"), t("pending"), t("missingRule")],
        ]}
      />
    </Doc>
  );
}

export function Units() {
  const t = useTranslations("DesignSystem.samples.foundations.units");
  return (
    <Doc id="units">
      <Grid
        section="units"
        head={[t("what"), t("unit"), t("why")]}
        rows={[
          [t("sizes"), "rem", t("sizesWhy")],
          [t("line"), t("none"), t("lineWhy")],
          [t("letters"), "em", t("lineWhy")],
          [t("hairlines"), "px", t("hairlinesWhy")],
          [t("tree"), "px", t("treeWhy")],
        ]}
      />
    </Doc>
  );
}
