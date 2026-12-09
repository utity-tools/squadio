"use client";

import { AnimatePresence, motion } from "motion/react";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { STATUS_TONE, useSummaryFormat } from "@/components/summary/summary-format";
import { Chip } from "@/components/ui/chip";
import { GUIDE_CLOUD, type GuideMember } from "@/lib/demo/guide-case";
import type { LandingScenes, SceneFigures } from "@/lib/landing/scenes";
import { cn } from "@/lib/utils";

import { EASE, Ticker, useReducedMotion } from "./landing-motion";

// The scenario editor drawn with the app's tokens at the landing's size, from the demo's Plan A.
// It is a picture (role="img"), named by its figures at their end; the scenes move it. Names,
// roles and categories are the demo's data, in English as the editor shows them.

/** How busy each bench card looks: an illustration, not the demo's occupancy, which moves. */
const BENCH_FILL = [20, 60, 0, 50];

type EditorProps = {
  scenes: LandingScenes;
  figures: SceneFigures;
  /** The team scene's junior sits under the tech lead. */
  added?: boolean;
  /** The hero builds the team and counts the margin up from 0 on mount. */
  assemble?: boolean;
  className?: string;
};

export function LandingEditor({
  scenes,
  figures,
  added = false,
  assemble = false,
  className,
}: EditorProps) {
  const t = useTranslations("Landing.editor");
  const format = useSummaryFormat();
  const [manager, ...reports] = scenes.team;

  return (
    <div
      role="img"
      aria-label={t("label", {
        project: scenes.project.name,
        amount: format.euros(figures.margin),
        percent: format.percent(figures.marginBasisPoints),
      })}
      className={cn(
        "overflow-hidden rounded-xl border bg-background text-start text-foreground select-none",
        className,
      )}
    >
      <TopBar scenes={scenes} />
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_16rem] lg:grid-cols-[12.5rem_minmax(0,1fr)_17rem]">
        <Bench scenes={scenes} hideFirst={added} />
        <div className="relative flex flex-col items-center bg-muted bg-[radial-gradient(color-mix(in_oklab,var(--muted-foreground)_22%,transparent)_0.0625rem,transparent_0.0625rem)] bg-size-[1rem_1rem] p-4 max-md:gap-2 md:px-5 md:pt-7 md:pb-10">
          {manager && (
            <Node member={manager} index={0} assemble={assemble} className="w-full md:w-48" />
          )}
          <Line className="h-4" index={1} assemble={assemble} />
          <Line horizontal className="w-2/3" index={1} assemble={assemble} />
          <div className="grid w-full max-w-[36rem] grid-cols-1 gap-2 md:grid-cols-3 md:gap-3">
            {reports.map((member, n) => (
              <div key={member.id} className="flex flex-col items-center">
                <Line className="h-3.5" index={2 + n} assemble={assemble} />
                <Node member={member} index={2 + n} assemble={assemble} className="w-full" />
              </div>
            ))}
          </div>
          <div className="flex w-full max-w-[36rem] flex-col">
            <Line className="ms-[16.6%] h-4" index={5} assemble={assemble} />
            <div className="relative w-full md:w-1/3">
              <AnimatePresence initial={false} mode="popLayout">
                {added ? (
                  <motion.div
                    key="junior"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.24, ease: EASE }}
                  >
                    <Node
                      member={{
                        id: "added",
                        projectRole: scenes.added.role,
                        person: scenes.added.person,
                        allocation: scenes.added.allocation,
                        weeklyHours: scenes.added.weeklyHours,
                        reportsTo: null,
                      }}
                      index={5}
                      highlight
                      className="w-full"
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="slot"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col gap-0.5 rounded-lg border border-dashed border-brand bg-[color-mix(in_oklab,var(--brand)_6%,var(--card))] px-3 py-2.5"
                  >
                    <span className="text-caption font-semibold text-brand-text">{t("drop")}</span>
                    <span className="text-caption text-muted-foreground">
                      {t("dropLead", { lead: scenes.added.lead })}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
        <Ledger scenes={scenes} figures={figures} assemble={assemble} />
      </div>
    </div>
  );
}

function TopBar({ scenes }: { scenes: LandingScenes }) {
  const t = useTranslations("Landing.editor");
  return (
    <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <Logo wordmark={false} size={16} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-caption text-muted-foreground">
            {t("projects")} › {scenes.project.name} · {scenes.project.client}
          </span>
          <span className="flex items-center gap-1.5 font-heading text-[0.9375rem] font-bold">
            Plan A
            <Chip tone="muted" className="font-sans">
              {t("fixedPrice")}
            </Chip>
          </span>
        </div>
      </div>
      <span className="inline-flex rounded-md border border-input p-0.5 text-caption text-muted-foreground max-sm:hidden">
        <span className="rounded-sm bg-primary px-2.5 py-0.5 text-primary-foreground">
          {t("tree")}
        </span>
        <span className="px-2.5 py-0.5">{t("table")}</span>
      </span>
    </div>
  );
}

function Bench({ scenes, hideFirst }: { scenes: LandingScenes; hideFirst: boolean }) {
  const t = useTranslations("Landing.editor");
  let card = 0;
  return (
    <div className="flex flex-col gap-2 border-e bg-background p-3.5 max-lg:hidden">
      <span className="text-caption font-semibold">{t("bench")}</span>
      <span className="text-caption leading-snug text-muted-foreground">{t("benchHint")}</span>
      {scenes.bench.map(({ category, people }) => (
        <div key={category} className="contents">
          <span className="mt-1.5 text-caption font-medium text-muted-foreground">{category}</span>
          {people.map((name) => {
            const n = card++;
            return (
              <div
                key={name}
                className={cn(
                  "flex flex-col gap-1.5 rounded-lg border bg-card px-2.5 py-2 text-caption shadow-xs",
                  n === 0 && hideFirst && "opacity-0",
                )}
              >
                <span className="truncate font-medium">{name}</span>
                <span className="h-1 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-brand"
                    style={{ width: `${BENCH_FILL[n] ?? 0}%` }}
                  />
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Node({
  member,
  index,
  assemble = false,
  highlight = false,
  className,
}: {
  member: GuideMember;
  index: number;
  assemble?: boolean;
  highlight?: boolean;
  className?: string;
}) {
  const t = useTranslations("Landing.editor");
  const open = member.person === null;
  return (
    <Appear index={index} assemble={assemble} className={className}>
      <div
        className={cn(
          "flex min-w-0 flex-col gap-0.5 rounded-lg border bg-card px-3 py-2.5 shadow-xs",
          open && "border-[0.09375rem] border-dashed border-muted-foreground shadow-none",
          highlight &&
            "border-brand shadow-[0_0_0_0.1875rem_color-mix(in_oklab,var(--brand)_22%,transparent)]",
        )}
      >
        <span className="truncate text-small font-semibold">{member.projectRole}</span>
        <span className="truncate text-caption text-muted-foreground">
          {member.person ?? t("vacant")}
        </span>
        <span className="text-caption whitespace-nowrap text-muted-foreground tabular-nums">
          {t("seat", { allocation: member.allocation, hours: member.weeklyHours })}
        </span>
      </div>
    </Appear>
  );
}

function Line({
  horizontal = false,
  index,
  assemble,
  className,
}: {
  horizontal?: boolean;
  index: number;
  assemble: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const animated = assemble && !reduce;
  return (
    <motion.span
      aria-hidden
      initial={animated ? { [horizontal ? "scaleX" : "scaleY"]: 0 } : false}
      animate={{ scaleX: 1, scaleY: 1 }}
      transition={{ duration: 0.3, delay: 0.15 + index * 0.12, ease: EASE }}
      className={cn(
        "block origin-top bg-muted-foreground max-md:hidden",
        horizontal ? "h-px origin-center" : "w-px",
        className,
      )}
    />
  );
}

function Appear({
  index,
  assemble,
  className,
  children,
}: {
  index: number;
  assemble: boolean;
  className?: string;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const animated = assemble && !reduce;
  return (
    <motion.div
      initial={animated ? { opacity: 0, y: 12, scale: 0.97 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, delay: 0.2 + index * 0.12, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function Ledger({
  scenes,
  figures,
  assemble,
}: {
  scenes: LandingScenes;
  figures: SceneFigures;
  assemble: boolean;
}) {
  const t = useTranslations("Landing.editor");
  const ts = useTranslations("Summary.headline.status");
  const format = useSummaryFormat();
  const count = (value: number) => (
    <Ticker
      value={value}
      format={format.euros}
      from={assemble ? 0 : value}
      duration={assemble ? 1.1 : 0.6}
      delay={assemble ? 0.9 : 0}
    />
  );
  const { settings } = scenes;
  const lines: { label: string; value: number; subtotal?: boolean }[] = [
    { label: t("staff"), value: figures.staff },
    { label: GUIDE_CLOUD.label, value: figures.cloud },
    {
      label: t("overhead", { percent: format.percent(settings.overheadBasisPoints) }),
      value: figures.overhead,
    },
    {
      label: t("buffer", { percent: format.percent(settings.bufferBasisPoints) }),
      value: figures.buffer,
    },
    { label: t("total"), value: figures.total, subtotal: true },
    { label: t("revenue"), value: figures.revenue },
    { label: t("margin"), value: figures.margin, subtotal: true },
  ];
  return (
    <div className="flex flex-col gap-0.5 border-t bg-background px-4.5 py-4 md:border-s md:border-t-0">
      <span className="text-caption text-muted-foreground">{t("margin")}</span>
      <span className="text-[1.875rem] leading-tight font-semibold tracking-[-0.02em] whitespace-nowrap tabular-nums">
        {count(figures.margin)}
      </span>
      <div className="mt-1 mb-2.5 flex flex-wrap items-center gap-2">
        <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
          <Ticker
            value={figures.marginBasisPoints}
            format={format.percent}
            from={assemble ? 0 : figures.marginBasisPoints}
            duration={assemble ? 1.1 : 0.6}
            delay={assemble ? 0.9 : 0}
          />
        </span>
        <Chip tone={STATUS_TONE[figures.status]} className="transition-colors duration-300">
          {t("statusWithTarget", {
            status: ts(figures.status),
            target: format.percent(settings.targetBasisPoints),
          })}
        </Chip>
      </div>
      {lines.map(({ label, value, subtotal }) => (
        <div
          key={label}
          className={cn(
            "flex justify-between gap-3 py-1 text-small",
            subtotal ? "border-t font-semibold" : "max-md:hidden",
          )}
        >
          <span className={subtotal ? "text-foreground" : "text-muted-foreground"}>{label}</span>
          <span className="whitespace-nowrap tabular-nums">{count(value)}</span>
        </div>
      ))}
      {figures.rate !== null && (
        <div className="mt-1.5 flex justify-between gap-3 py-1 text-small max-md:hidden">
          <span className="text-muted-foreground">{t("rate")}</span>
          <span className="whitespace-nowrap tabular-nums">{format.rate(figures.rate)}</span>
        </div>
      )}
    </div>
  );
}
