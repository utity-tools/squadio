import { ArrowRightIcon, FilePenLineIcon, GitBranchIcon, GitCompareArrowsIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";

import { DuplicateButton, type SendDuplicate } from "@/components/scenario/duplicate-scenario";
import { ScenarioStateChip } from "@/components/scenario/scenario-state-chip";
import { useSummaryFormat } from "@/components/summary/summary-format";
import { buttonVariants } from "@/components/ui/button";
import { EmptyArt, EmptyState } from "@/components/ui/empty-state";
import { Panel, PanelTitle } from "@/components/ui/panel";
import type { AlternativeOrigin } from "@/db/load-alternative-origin";
import type { ProjectActivity } from "@/db/load-project-activity";
import { Link } from "@/i18n/navigation";
import {
  type PortfolioProject,
  type PortfolioScenario,
  categoryNames,
  marginOf,
  shownScenario,
} from "@/lib/portfolio/portfolio";
import { cn } from "@/lib/utils";

import { CompareForm, PICKED } from "./compare-form";
import { MarginFigure, MarginState } from "./margin";

// docs/domain.md, "The project page", and ADR 0017: the scenario that speaks for the project in a
// card, as a repository shows what it runs on, and the others hanging from it as branches.

export type ProjectScenariosProps = {
  project: PortfolioProject;
  /** The organization's categories, which name what a pending margin misses. */
  categories: { id: string; name: string }[];
  rateAccess: boolean;
  /** The revision the chosen scenario points at, and where each alternative came from: open data. */
  activity: Pick<ProjectActivity, "running" | "origins">;
  /** «Crear escenario», for a signed-in member only. */
  action?: ReactNode;
  /** The Server Action behind each scenario's «Duplicar», shown with rate access only. */
  duplicate?: SendDuplicate;
  /**
   * Where «Comparar» leads, the comparison page's path with its locale, and the page's `?access=`.
   * Teams and hours hold no money, so everyone compares (docs/domain.md, "Comparing scenarios").
   */
  compare?: { action: string; access?: string };
  /** The page's query, `?access=none` or empty, kept on each link. */
  query?: string;
};

/** What the card and the branches share of the page. */
type Shared = Pick<ProjectScenariosProps, "project" | "categories" | "activity" | "duplicate"> & {
  query: string;
  /** The one comparison form's id, or null when there is nothing to tick. */
  compareId: string | null;
};

/** The project's scenarios: the one that speaks for it, and the others hanging from it. */
export function ProjectScenarios({
  project,
  categories,
  rateAccess,
  activity,
  action,
  duplicate,
  compare,
  query = "",
}: ProjectScenariosProps) {
  const t = useTranslations("Project");
  const formId = useId();
  const titleId = useId();
  const { scenarios } = project;

  if (scenarios.length === 0) {
    return (
      <Panel aria-labelledby={titleId}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <PanelTitle id={titleId}>{t("scenarios")}</PanelTitle>
          {action}
        </div>
        <EmptyState
          art={<EmptyArt variant="outline" />}
          title={t("noScenarios")}
          description={t("noScenariosDescription")}
          level={3}
          className="py-6"
        />
      </Panel>
    );
  }

  const shown = shownScenario(project);
  const branches =
    shown.state === "unchosen"
      ? scenarios
      : scenarios.filter((scenario) => scenario !== shown.scenario);
  // A comparison takes two or three scenarios: with one, there is nothing to tick.
  const picking = compare !== undefined && scenarios.length >= 2;
  const shared: Shared = {
    project,
    categories,
    activity,
    // Extra costs are restricted money: duplicating needs rate access (ADR 0005).
    duplicate: rateAccess ? duplicate : undefined,
    query,
    compareId: picking ? formId : null,
  };

  return (
    <section aria-label={t("scenarios")} className="flex min-w-0 flex-col">
      {shown.state === "unchosen" ? (
        <NoneChosen count={shown.count} />
      ) : (
        <ShownCard scenario={shown.scenario} shared={shared} />
      )}
      <div className="relative flex min-h-4 flex-wrap items-center justify-between gap-3 py-2 ps-11">
        {branches.length > 0 && (
          <>
            {/* The thread, from the card down to the branches. */}
            <span aria-hidden className="absolute inset-y-0 start-4 w-px bg-border" />
            <h2 id={titleId} className="py-1.5 text-body font-semibold">
              {t(shown.state === "unchosen" ? "branches.all" : "branches.others", {
                count: branches.length,
              })}
            </h2>
          </>
        )}
        {action && <div className="ms-auto">{action}</div>}
      </div>
      {branches.length > 0 && (
        // role="list": Tailwind removes list-style, and Safari then drops the list's semantics.
        <ul role="list" aria-labelledby={titleId} className="flex flex-col gap-2">
          {branches.map((scenario, index) => (
            <Branch
              key={scenario.id}
              scenario={scenario}
              shared={shared}
              last={index === branches.length - 1}
            />
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-2 ps-11 pt-3">
        {picking && <CompareForm id={formId} action={compare.action} access={compare.access} />}
        <p className="text-small text-muted-foreground">{t("note")}</p>
      </div>
    </section>
  );
}

/** With none chosen and two or more, how many wait to be compared. */
function NoneChosen({ count }: { count: number }) {
  const t = useTranslations("Project.running");
  return (
    <Panel className="flex-row items-center gap-4 border-dashed shadow-none">
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
      >
        <GitCompareArrowsIcon className="size-5" />
      </span>
      <div className="flex min-w-0 flex-col">
        <h2 className="text-heading font-semibold">{t("none")}</h2>
        <p className="text-body text-muted-foreground">{t("noneDetail", { count })}</p>
      </div>
    </Panel>
  );
}

/** The chosen scenario, or the only one, as a preview with a way in. */
function ShownCard({ scenario, shared }: { scenario: PortfolioScenario; shared: Shared }) {
  const t = useTranslations("Project.running");
  const format = useFormatter();
  const titleId = useId();
  const margin = useMargin(scenario, shared);
  const { running } = shared.activity;

  return (
    <Panel aria-labelledby={titleId} className="gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-caption text-muted-foreground">
        <p className="font-semibold">{t(scenario.chosen ? "title" : "only")}</p>
        {scenario.chosen && running && (
          <Link
            href={`/revisions/${running.id}${shared.query}`}
            className="underline decoration-border underline-offset-4 hover:decoration-foreground"
          >
            {t("pointsAt", {
              number: running.number,
              date: format.dateTime(running.madeAt, {
                dateStyle: "medium",
                timeZone: "Europe/Madrid",
              }),
            })}
          </Link>
        )}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 id={titleId} className="text-title font-semibold wrap-anywhere">
              {scenario.name}
            </h2>
            <ScenarioStateChip chosen={scenario.chosen} alternative={scenario.alternative} />
          </div>
          <TeamLine scenario={scenario} className="text-body" />
          <OriginLine scenario={scenario} shared={shared} />
        </div>
        {margin && (
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <p className="text-caption text-muted-foreground">{t("netMargin")}</p>
            <p className="text-page font-semibold whitespace-nowrap tabular-nums">
              <MarginFigure margin={margin} />
            </p>
            <MarginState margin={margin} />
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t pt-3">
        {shared.compareId && (
          <label className="me-auto flex min-h-8 items-center gap-2 text-small text-muted-foreground">
            <CompareTick scenario={scenario} formId={shared.compareId} />
            <span aria-hidden>{t("compare")}</span>
          </label>
        )}
        <Duplicate scenario={scenario} shared={shared} />
        <Link
          href={`/scenarios/${scenario.id}${shared.query}`}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          {t("open")}
          <ArrowRightIcon aria-hidden />
        </Link>
      </div>
    </Panel>
  );
}

/** A scenario hanging from the card: a dot in its state's colour and its row. */
function Branch({
  scenario,
  shared,
  last,
}: {
  scenario: PortfolioScenario;
  shared: Shared;
  last: boolean;
}) {
  const margin = useMargin(scenario, shared);
  const Icon = scenario.alternative ? GitBranchIcon : FilePenLineIcon;

  return (
    <li className="relative flex items-center gap-3">
      {/* The thread, across the gap above and down to this dot, or on to the next branch. */}
      <span
        aria-hidden
        className={cn("absolute start-4 -top-2 w-px bg-border", last ? "bottom-1/2" : "bottom-0")}
      />
      <span
        aria-hidden
        className={cn(
          "relative grid size-8 shrink-0 place-items-center rounded-full",
          scenario.alternative
            ? "bg-alt text-alt-foreground"
            : "bg-background text-muted-foreground ring-1 ring-border",
        )}
      >
        <Icon className="size-3.5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 rounded-[10px] border bg-card px-3 py-2.5">
        {shared.compareId && <CompareTick scenario={scenario} formId={shared.compareId} />}
        <div className="flex min-w-0 flex-1 basis-40 flex-col">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Link
              href={`/scenarios/${scenario.id}${shared.query}`}
              className="text-body font-semibold wrap-anywhere underline-offset-2 hover:underline"
            >
              {scenario.name}
            </Link>{" "}
            <ScenarioStateChip chosen={false} alternative={scenario.alternative} />
          </span>
          <TeamLine scenario={scenario} className="text-caption" />
          <OriginLine scenario={scenario} shared={shared} />
        </div>
        {margin && (
          <div className="ms-auto flex max-w-56 flex-col items-end gap-0.5 text-end text-body">
            <span className="font-semibold whitespace-nowrap tabular-nums">
              <MarginFigure margin={margin} />
            </span>
            <MarginState margin={margin} />
          </div>
        )}
        <Duplicate scenario={scenario} shared={shared} />
      </div>
    </li>
  );
}

/** A scenario's margin, only with rate access: without it there is no money to work one out. */
function useMargin(scenario: PortfolioScenario, { project, categories }: Shared) {
  if (!scenario.money) return null;
  return marginOf(scenario.money, categoryNames({ categories }), project.pricingModel);
}

function CompareTick({ scenario, formId }: { scenario: PortfolioScenario; formId: string }) {
  const t = useTranslations("Comparison.pick");
  return (
    <input
      type="checkbox"
      name={PICKED}
      value={scenario.id}
      form={formId}
      aria-label={t("label", { name: scenario.name })}
      className="size-4 shrink-0 accent-brand-solid"
    />
  );
}

function Duplicate({ scenario, shared }: { scenario: PortfolioScenario; shared: Shared }) {
  if (!shared.duplicate) return null;
  return (
    <DuplicateButton
      scenarioId={scenario.id}
      name={scenario.name}
      send={shared.duplicate}
      iconOnly
    />
  );
}

/** The team's size and its effective hours. */
function TeamLine({ scenario, className }: { scenario: PortfolioScenario; className: string }) {
  const t = useTranslations("Project");
  const { hours } = useSummaryFormat();
  const { people, openRoles } = scenario;
  let team = t("noTeam");
  if (people > 0) team = t("team", { people, openRoles });
  else if (openRoles > 0) team = t("openRolesOnly", { openRoles });
  return (
    <p className={cn("text-muted-foreground", className)}>
      {team}
      <span aria-hidden> · </span>
      <span className="sr-only">, </span>
      <span className="whitespace-nowrap">
        {t("effectiveHours", { hours: hours(scenario.effectiveHours) })}
      </span>
    </p>
  );
}

/** Where an alternative came from: the thread alone would say the card's scenario. */
function OriginLine({ scenario, shared }: { scenario: PortfolioScenario; shared: Shared }) {
  const t = useTranslations("Project.origin");
  const origin: AlternativeOrigin | undefined = shared.activity.origins.get(scenario.id);
  if (!origin) return null;
  const { revision } = origin;
  return (
    <p className="text-caption wrap-anywhere text-muted-foreground">
      {revision
        ? t.rich("from", {
            scenario: revision.scenarioName,
            number: revision.number,
            link: (chunks) => (
              <Link
                href={`/revisions/${revision.id}${shared.query}`}
                className="underline decoration-border underline-offset-4 hover:decoration-foreground"
              >
                {chunks}
              </Link>
            ),
          })
        : t("deleted")}
    </p>
  );
}
