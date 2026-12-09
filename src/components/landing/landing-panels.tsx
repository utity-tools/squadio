"use client";

import { LockIcon, TriangleAlertIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useEffect, useId, useState } from "react";

import { useSummaryFormat } from "@/components/summary/summary-format";
import type { LandingScenes, SceneFigures } from "@/lib/landing/scenes";
import { cn } from "@/lib/utils";

import { LandingEditor } from "./landing-editor";
import { EASE, Ticker, usePlaying, useReducedMotion } from "./landing-motion";

// The landing's product panels (ADR 0018): each a window of the app at the landing's size, from
// the demo's Plan A and the change its scene makes. Each plays when it comes into view and shows
// its end state with reduced motion. Colour only where the margin's status is.

type Tone = "ok" | "warn" | "bad";
const TONE_TEXT: Record<Tone, string> = {
  ok: "text-status-ok-text",
  warn: "text-status-warn-text",
  bad: "text-status-bad-text",
};
const toneOf = (status: SceneFigures["status"]): Tone =>
  status === "green" ? "ok" : status === "amber" ? "warn" : "bad";

/** A window of the app: a hairline, a lifted surface and a deep shadow. */
function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-white/8 bg-stage-raised shadow-[0_2rem_5rem_-1.5rem_rgb(0_0_0/70%)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

function PanelBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-10 items-center gap-2 border-b border-white/6 px-4 text-small text-stage-muted">
      {children}
    </div>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="text-stage-muted">{label}</dt>
      <dd className="whitespace-nowrap text-stage-ink tabular-nums">{children}</dd>
    </div>
  );
}

/* ——— Hero: the editor, flat, on its own surface ——— */

export function HeroFrame({ scenes }: { scenes: LandingScenes }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-stage-raised p-2 shadow-[0_2.5rem_6rem_-1rem_rgb(0_0_0/80%)]">
      <LandingEditor
        scenes={scenes}
        figures={scenes.planA}
        assemble
        className="rounded-lg border-white/8"
      />
    </div>
  );
}

/* ——— Equipo: a junior joins from the bench and the margin recalculates ——— */

export function TeamPanel({ scenes }: { scenes: LandingScenes }) {
  const t = useTranslations("Landing.activity");
  const format = useSummaryFormat();
  const [ref, playing] = usePlaying(0.5);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setAdded(playing), playing ? 700 : 0);
    return () => clearTimeout(timer);
  }, [playing]);

  const before = scenes.planA;
  const after = scenes.withJunior;
  return (
    <div ref={ref} className="relative">
      <div className="lg:ms-[18%]">
        <LandingEditor
          scenes={scenes}
          figures={added ? after : before}
          added={added}
          className="rounded-xl border-white/8 shadow-[0_2rem_5rem_-1.5rem_rgb(0_0_0/70%)]"
        />
      </div>
      <Panel className="mt-4 w-full max-w-[22rem] lg:absolute lg:top-16 lg:left-0 lg:mt-0">
        <PanelBar>
          <span aria-hidden className="size-1.5 rounded-full bg-stage-faint" />
          {t("title")}
        </PanelBar>
        <ol className="flex flex-col gap-4 p-4 text-small leading-5">
          {(["first", "second"] as const).map((key) => (
            <li key={key} className="flex gap-3">
              <span
                aria-hidden
                className="grid size-6 shrink-0 place-items-center rounded-full bg-white/8 text-caption text-stage-body"
              >
                {t(`${key}.who`).charAt(0)}
              </span>
              <div className="flex flex-col gap-0.5">
                <span>
                  <span className="text-stage-ink">{t(`${key}.who`)}</span>
                  <span className="text-stage-faint"> · {t(`${key}.when`)}</span>
                </span>
                <span className="text-stage-muted">{t(`${key}.text`)}</span>
              </div>
            </li>
          ))}
          <li
            className={cn(
              "rounded-lg border border-white/8 bg-white/[0.03] p-3 text-stage-muted transition-opacity duration-500",
              !added && "opacity-0",
            )}
          >
            {t.rich("added", {
              person: scenes.added.person,
              allocation: scenes.added.allocation,
              from: format.percent(before.marginBasisPoints),
              to: format.percent(after.marginBasisPoints),
              who: (chunks) => <span className="text-stage-ink">{chunks}</span>,
              before: (chunks) => (
                <span className="whitespace-nowrap text-stage-ink tabular-nums">{chunks}</span>
              ),
              after: (chunks) => (
                <span
                  className={cn("whitespace-nowrap tabular-nums", TONE_TEXT[toneOf(after.status)])}
                >
                  {chunks}
                </span>
              ),
            })}
          </li>
        </ol>
      </Panel>
    </div>
  );
}

/* ——— Plazos: one more week at the same price ——— */

const DAY = 86_400_000;
const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY;
/** The calendar's track: March to December 2027, around Plan A's dates. */
const TRACK = { from: "2027-03-01", to: "2027-12-31" };
const MONTHS = Array.from({ length: 10 }, (_, n) => `2027-${String(n + 3).padStart(2, "0")}-01`);

export function TimelinePanel({ scenes }: { scenes: LandingScenes }) {
  const t = useTranslations("Landing.timeline");
  const format = useSummaryFormat();
  const dates = useFormatter();
  const [ref, playing] = usePlaying();
  const { start, end, later, figures } = scenes.week;
  const now = playing ? figures : scenes.planA;
  const span = days(TRACK.from, TRACK.to);
  const left = (days(TRACK.from, start) / span) * 100;
  const width = (days(start, end) / span) * 100;
  const extra = (days(end, later) / span) * 100;
  const date = (iso: string) =>
    dates.dateTime(new Date(`${iso}T00:00:00Z`), {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const month = (iso: string) =>
    dates.dateTime(new Date(`${iso}T00:00:00Z`), { month: "short", timeZone: "UTC" });

  return (
    <div
      ref={ref}
      role="img"
      aria-label={t("label", {
        project: scenes.project.name,
        end: date(end),
        later: date(later),
        from: format.euros(scenes.planA.margin),
        to: format.euros(figures.margin),
      })}
      className="relative"
    >
      <Panel>
        <PanelBar>
          {scenes.project.name}
          <span aria-hidden className="text-stage-faint">
            ›
          </span>
          {t("title")}
        </PanelBar>
        <div className="relative px-4 pt-3 pb-6">
          <div className="grid grid-cols-10 text-caption text-stage-faint">
            {MONTHS.map((m) => (
              <span key={m}>{month(m)}</span>
            ))}
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-4 top-9 bottom-0 grid grid-cols-10"
          >
            {MONTHS.map((m) => (
              <span key={m} className="border-s border-white/[0.04]" />
            ))}
          </div>
          <ul className="relative mt-4 flex flex-col gap-3">
            {scenes.team.map((member) => (
              <li key={member.id} className="flex flex-col gap-1.5">
                <span className="text-small text-stage-body">
                  {member.projectRole}
                  <span className="text-stage-faint">
                    {" "}
                    · {member.person ?? t("vacant")} ·{" "}
                    <span className="whitespace-nowrap">
                      {dates.number(member.allocation / 100, { style: "percent" })}
                    </span>
                  </span>
                </span>
                <div className="relative h-6">
                  {/* One bar that grows by the extra week; its new end lights in the spark. */}
                  <motion.div
                    className="absolute inset-y-0 overflow-hidden rounded-md border border-white/10 bg-white/[0.06]"
                    style={{ left: `${left}%` }}
                    initial={false}
                    animate={{ width: `${playing ? width + extra : width}%` }}
                    transition={{ duration: 0.8, ease: EASE, delay: playing ? 0.3 : 0 }}
                  >
                    <motion.span
                      aria-hidden
                      className="absolute inset-y-0 right-0 w-1/4 bg-[linear-gradient(90deg,transparent,color-mix(in_oklab,var(--color-spark-from)_30%,transparent)_55%,color-mix(in_oklab,var(--color-spark-to)_45%,transparent))]"
                      initial={false}
                      animate={{ opacity: playing ? 1 : 0 }}
                      transition={{ duration: 0.6, ease: EASE, delay: playing ? 0.5 : 0 }}
                    />
                  </motion.div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Panel>

      <Panel className="mt-4 lg:absolute lg:top-14 lg:right-6 lg:mt-0 lg:w-[20rem]">
        <PanelBar>{t("margin")}</PanelBar>
        <div className="flex flex-col gap-5 p-5">
          <span
            className={cn(
              "text-[2.5rem] leading-none font-[510] tracking-[-0.022em] whitespace-nowrap tabular-nums",
              TONE_TEXT[toneOf(now.status)],
            )}
          >
            <Ticker value={now.marginBasisPoints} format={format.percent} duration={0.8} />
          </span>
          <dl className="flex flex-col divide-y divide-white/6 border-t border-white/6 text-small">
            <Line label={t("end")}>
              <span className="text-stage-faint line-through">{date(end)}</span>{" "}
              <span className={cn("transition-opacity", !playing && "opacity-0")}>
                {date(later)}
              </span>
            </Line>
            <Line label={t("price")}>{format.euros(scenes.planA.revenue)}</Line>
            <Line label={t("total")}>
              <Ticker value={now.total} format={format.euros} duration={0.8} />
            </Line>
            <Line label={t("margin")}>
              <Ticker value={now.margin} format={format.euros} duration={0.8} />
            </Line>
          </dl>
        </div>
      </Panel>
    </div>
  );
}

/* ——— Escenarios: Plan A against Plan B ——— */

export function ComparePanel({ scenes }: { scenes: LandingScenes }) {
  const t = useTranslations("Landing.compare");
  const format = useSummaryFormat();
  const [ref, playing] = usePlaying();
  const plans = [
    { key: "planA", team: t("teamA"), figures: scenes.planA },
    { key: "planB", team: t("teamB"), figures: scenes.planB },
  ] as const;

  return (
    <div
      ref={ref}
      role="img"
      aria-label={t("label", {
        marginA: format.euros(scenes.planA.margin),
        percentA: format.percent(scenes.planA.marginBasisPoints),
        marginB: format.euros(scenes.planB.margin),
        percentB: format.percent(scenes.planB.marginBasisPoints),
        chosen: t(scenes.chosen),
      })}
    >
      <Panel>
        <PanelBar>
          {scenes.project.name}
          <span aria-hidden className="text-stage-faint">
            ›
          </span>
          {t("title")}
        </PanelBar>
        <div className="grid divide-white/6 max-md:divide-y md:grid-cols-2 md:divide-x">
          {plans.map(({ key, team, figures }, n) => (
            <div key={key} className="flex flex-col gap-5 p-6">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[1.0625rem] font-[510] text-stage-ink">{t(key)}</span>
                <AnimatePresence>
                  {playing && key === scenes.chosen && (
                    <motion.span
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.3, ease: EASE, delay: 1 }}
                      className="rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-caption text-stage-ink"
                    >
                      {t("chosen")}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
              <span className="text-small text-stage-muted">{team}</span>
              <span
                className={cn(
                  "text-[clamp(2.75rem,2rem+2.4vw,4rem)] leading-none font-[510] tracking-[-0.03em] whitespace-nowrap tabular-nums",
                  TONE_TEXT[toneOf(figures.status)],
                )}
              >
                <Ticker
                  value={playing ? figures.marginBasisPoints : 0}
                  format={format.percent}
                  duration={1}
                  delay={n * 0.15}
                />
              </span>
              <dl className="flex flex-col divide-y divide-white/6 border-t border-white/6 text-small">
                <Line label={t("margin")}>
                  <Ticker value={playing ? figures.margin : 0} format={format.euros} duration={1} />
                </Line>
                <Line label={t("total")}>{format.euros(figures.total)}</Line>
                <Line label={t("versusA")}>
                  {n === 0 ? "—" : format.change(figures.margin - scenes.planA.margin)}
                </Line>
              </dl>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

/* ——— Permisos: each one sees their own ——— */

export const ACCESS_VIEWS = ["rates", "hidden", "missing"] as const;
type View = (typeof ACCESS_VIEWS)[number];

/** The view after `view`, round. */
export const nextView = (view: View): View =>
  ACCESS_VIEWS[(ACCESS_VIEWS.indexOf(view) + 1) % ACCESS_VIEWS.length] ?? "rates";

/**
 * The cost by category as each one sees it, in three tabs. They turn on their own while the panel
 * is in view, for one round, until someone hovers, focuses or chooses a tab, and never with reduced
 * motion. The
 * tabs follow the ARIA tabs pattern: arrows, Home and End move and choose.
 */
export function AccessPanel({ scenes }: { scenes: LandingScenes }) {
  const t = useTranslations("Landing.accessPanel");
  const format = useSummaryFormat();
  const [ref, playing] = usePlaying();
  const [view, setView] = useState<View>("rates");
  const [touched, setTouched] = useState(false);
  const [turns, setTurns] = useState(0);
  const reduce = useReducedMotion();
  const id = useId();
  const tabId = (key: View) => `${id}-tab-${key}`;
  const panelId = `${id}-panel`;

  // One round of the views, back to the first, then it stays: nothing keeps changing on its own.
  const rotating = playing && !touched && !reduce && turns < ACCESS_VIEWS.length;
  useEffect(() => {
    if (!rotating) return;
    const timer = setInterval(() => {
      setView(nextView);
      setTurns((n) => n + 1);
    }, 3200);
    return () => clearInterval(timer);
  }, [rotating]);

  function choose(next: View) {
    setTouched(true);
    setView(next);
    document.getElementById(tabId(next))?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const index = ACCESS_VIEWS.indexOf(view);
    const last = ACCESS_VIEWS.length - 1;
    const target = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    const next = target === undefined ? undefined : ACCESS_VIEWS[target];
    if (!next) return;
    event.preventDefault();
    choose(next);
  }

  const hours = (h: number) => t("hoursValue", { hours: Math.round(h) });
  const money = (value: number | null) =>
    value === null ? (
      <span className={cn("inline-flex items-center gap-1.5", TONE_TEXT.warn)}>
        <TriangleAlertIcon aria-hidden className="size-3.5" />
        {t("pending")}
      </span>
    ) : (
      format.euros(value)
    );
  const totals =
    view === "missing"
      ? scenes.withoutRate
      : { total: scenes.planA.total, margin: scenes.planA.margin };

  return (
    <div ref={ref} onPointerEnter={() => setTouched(true)} onFocus={() => setTouched(true)}>
      <Panel className="mx-auto max-w-[48rem]">
        <div className="flex flex-wrap items-center gap-2 border-b border-white/6 px-4 py-2 text-small text-stage-muted">
          <span className="me-auto">{t("title")}</span>
          <div role="tablist" aria-label={t("views")} className="flex gap-1">
            {ACCESS_VIEWS.map((key) => (
              <button
                key={key}
                id={tabId(key)}
                role="tab"
                type="button"
                aria-selected={view === key}
                aria-controls={panelId}
                tabIndex={view === key ? 0 : -1}
                onClick={() => choose(key)}
                onKeyDown={onKeyDown}
                className={cn(
                  "min-h-8 rounded-md px-2.5 py-1 text-caption transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-ink",
                  view === key
                    ? "bg-white/8 text-stage-ink"
                    : "text-stage-muted hover:text-stage-ink",
                )}
              >
                {t(key)}
              </button>
            ))}
          </div>
        </div>
        <div
          id={panelId}
          role="tabpanel"
          aria-labelledby={tabId(view)}
          className="px-5 pb-5 text-small"
        >
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/6 text-stage-faint">
                <th scope="col" className="py-2.5 text-start font-normal">
                  {t("category")}
                </th>
                <th scope="col" className="w-20 py-2.5 text-end font-normal">
                  {t("hours")}
                </th>
                <th scope="col" className="w-32 py-2.5 text-end font-normal">
                  {view === "hidden" ? <span className="sr-only">{t("cost")}</span> : t("cost")}
                </th>
              </tr>
            </thead>
            <tbody>
              {scenes.byCategory.map((c) => (
                <tr key={c.name} className="border-b border-white/6 tabular-nums">
                  <th scope="row" className="py-2.5 text-start font-normal text-stage-ink">
                    {c.name}
                  </th>
                  <td className="py-2.5 text-end whitespace-nowrap text-stage-muted">
                    {hours(c.hours)}
                  </td>
                  <td className="py-2.5 text-end whitespace-nowrap text-stage-ink">
                    {view === "hidden" ? (
                      <LockIcon
                        role="img"
                        aria-label={t("hiddenCost")}
                        className="ms-auto size-3.5 text-stage-faint"
                      />
                    ) : (
                      money(view === "missing" ? c.costWithoutRate : c.cost)
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {view === "hidden" ? (
            <p className="pt-4 text-stage-muted">{t("hiddenNote")}</p>
          ) : (
            <dl className="flex flex-col divide-y divide-white/6">
              <Line label={t("total")}>{money(totals.total)}</Line>
              <Line label={t("margin")}>{money(totals.margin)}</Line>
            </dl>
          )}
        </div>
      </Panel>
    </div>
  );
}
