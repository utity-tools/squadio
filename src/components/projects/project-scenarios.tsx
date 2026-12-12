import { CheckIcon, FilePenLineIcon, GitBranchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";

import { DuplicateButton, type SendDuplicate } from "@/components/scenario/duplicate-scenario";
import { ScenarioStateChip } from "@/components/scenario/scenario-state-chip";
import { Chip } from "@/components/ui/chip";
import { useSummaryFormat } from "@/components/summary/summary-format";
import { buttonVariants } from "@/components/ui/button";
import { StatePanel } from "@/components/ui/state-panel";
import { Panel, PanelTitle } from "@/components/ui/panel";
import type { AlternativeOrigin } from "@/db/load-alternative-origin";
import type { ProjectActivity } from "@/db/load-project-activity";
import { Link } from "@/i18n/navigation";
import {
  type PortfolioProject,
  type PortfolioScenario,
  categoryNames,
  marginOf,
} from "@/lib/portfolio/portfolio";
import { scenarioRows } from "@/lib/portfolio/scenario-rows";
import { cn } from "@/lib/utils";

import { CompareForm, CompareSelection, CompareTick } from "./compare-form";
import { MarginFigure, MarginState } from "./margin";

// docs/domain.md, "The project page", and ADR 0017 (I-04): the project's scenarios as rows of one
// grid. The chosen one goes on top with the brand's edge; each alternative hangs from the scenario
// it was derived from.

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

/** What every row shares of the page. */
type Shared = Pick<ProjectScenariosProps, "project" | "categories" | "activity" | "duplicate"> & {
  query: string;
  /** Whether there is something to compare, so each scenario has its tick. */
  picking: boolean;
};

const hidden = (chunks: ReactNode) => <span className="sr-only">{chunks}</span>;

/** The project's scenarios: one row each, the chosen one first, alternatives under their source. */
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
  const titleId = useId();
  const { scenarios } = project;

  if (scenarios.length === 0) {
    return (
      <Panel aria-labelledby={titleId}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <PanelTitle id={titleId}>{t("scenarios")}</PanelTitle>
          {action}
        </div>
        <StatePanel
          scene="scenarios"
          framed={false}
          title={t("noScenarios")}
          text={t("noScenariosDescription")}
          level={3}
          className="-mx-4 -mb-4 rounded-b-xl border-t"
        />
      </Panel>
    );
  }

  const sources = new Map(
    [...activity.origins].flatMap(([id, origin]) =>
      origin.revision ? [[id, origin.revision.scenarioId] as const] : [],
    ),
  );
  const rows = scenarioRows(scenarios, sources);
  const undecided = scenarios.length >= 2 && !scenarios.some((scenario) => scenario.chosen);
  // A comparison takes two or three scenarios: with one, there is nothing to tick.
  const picking = compare !== undefined && scenarios.length >= 2;
  const shared: Shared = {
    project,
    categories,
    activity,
    // Extra costs are restricted money: duplicating needs rate access (ADR 0005).
    duplicate: rateAccess ? duplicate : undefined,
    query,
    picking,
  };

  return (
    <CompareSelection>
      <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id={titleId} className="text-heading font-semibold">
            {t("scenarios")}
          </h2>
          {undecided && (
            <p className="text-small text-muted-foreground">
              {t("noneChosen", { count: scenarios.length })}
            </p>
          )}
        </div>
        {/* role="list": Tailwind removes list-style, and Safari then drops the list's semantics. */}
        <ul role="list" aria-labelledby={titleId} className="flex flex-col gap-3">
          {rows.map(({ scenario, hangs }, index) => (
            <li
              key={scenario.id}
              data-hangs={hangs || undefined}
              className={cn("relative", hangs && "ps-10")}
            >
              {hangs && (
                <>
                  {/* The elbow, from the row above to this one. */}
                  <span
                    aria-hidden
                    className="absolute start-5 -top-3 h-[calc(50%+0.75rem)] w-5 rounded-es-lg border-s border-b"
                  />
                  {rows[index + 1]?.hangs && (
                    // On to the next row that hangs: a deeper alternative hangs at the same indent.
                    <span aria-hidden className="absolute start-5 top-1/2 -bottom-3 border-s" />
                  )}
                </>
              )}
              <ScenarioRow scenario={scenario} hangs={hangs} shared={shared} />
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2">
          {action && <div className="self-start">{action}</div>}
          {picking && <CompareForm action={compare.action} access={compare.access} />}
          <p className="text-small text-muted-foreground">{t("note")}</p>
        </div>
      </section>
    </CompareSelection>
  );
}

/**
 * One scenario: its tick or its state's icon, its name, state, team, hours and origin, its margin
 * with rate access only, and its ways in. Narrow, the margin and the actions go below.
 */
function ScenarioRow({
  scenario,
  hangs,
  shared,
}: {
  scenario: PortfolioScenario;
  hangs: boolean;
  shared: Shared;
}) {
  const t = useTranslations("Project");
  const margin = useMargin(scenario, shared);
  const { running } = shared.activity;
  const Icon = scenario.chosen ? CheckIcon : scenario.alternative ? GitBranchIcon : FilePenLineIcon;

  return (
    <div
      data-slot="scenario-row"
      className={cn(
        "@container rounded-lg border bg-card px-4 py-3",
        scenario.chosen && "border-brand-solid",
      )}
    >
      <div
        className={cn(
          "grid grid-cols-[1rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2",
          margin
            ? "@xl:grid-cols-[1rem_minmax(0,1fr)_11rem_auto]"
            : "@xl:grid-cols-[1rem_minmax(0,1fr)_auto]",
        )}
      >
        {shared.picking ? (
          <CompareTick id={scenario.id} name={scenario.name} />
        ) : (
          <Icon aria-hidden className="size-4 text-muted-foreground" />
        )}
        <div className="flex min-w-0 flex-col gap-0.5">
          {/* Under a finger the name is 44 px, half of what it grows over the card's padding. */}
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pointer-coarse:-mt-3">
            <Link
              href={`/scenarios/${scenario.id}${shared.query}`}
              className="text-body font-semibold wrap-anywhere underline-offset-2 hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center"
            >
              {scenario.name}
            </Link>{" "}
            {scenario.chosen && running ? (
              <Chip tone="chosen">
                <CheckIcon aria-hidden />
                {t("chosenAt", { number: running.number })}
              </Chip>
            ) : (
              <ScenarioStateChip chosen={scenario.chosen} alternative={scenario.alternative} />
            )}
          </span>
          <p className="text-small text-muted-foreground">
            <TeamLine scenario={scenario} />
            <OriginLine scenario={scenario} hangs={hangs} shared={shared} />
          </p>
        </div>
        {margin && (
          <span className="col-start-2 flex flex-wrap items-center gap-x-2 gap-y-1 @xl:col-start-auto @xl:flex-col @xl:items-end @xl:gap-0.5 @xl:text-end">
            <span className="text-body font-semibold whitespace-nowrap tabular-nums">
              <MarginFigure margin={margin} />
            </span>
            <MarginState margin={margin} />
          </span>
        )}
        <span className="col-start-2 flex items-center gap-1 @xl:col-start-auto">
          <Duplicate scenario={scenario} shared={shared} />
          <Link
            href={`/scenarios/${scenario.id}${shared.query}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            {t.rich("open", { name: scenario.name, hidden })}
          </Link>
        </span>
      </div>
    </div>
  );
}

/** A scenario's margin, only with rate access: without it there is no money to work one out. */
function useMargin(scenario: PortfolioScenario, { project, categories }: Shared) {
  if (!scenario.money) return null;
  return marginOf(scenario.money, categoryNames({ categories }), project.pricingModel);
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
function TeamLine({ scenario }: { scenario: PortfolioScenario }) {
  const t = useTranslations("Project");
  const { hours } = useSummaryFormat();
  const { people, openRoles } = scenario;
  let team = t("noTeam");
  if (people > 0) team = t("team", { people, openRoles });
  else if (openRoles > 0) team = t("openRolesOnly", { openRoles });
  return (
    <>
      {team}
      <Dot />
      <span className="whitespace-nowrap">
        {t("effectiveHours", { hours: hours(scenario.effectiveHours) })}
      </span>
    </>
  );
}

/** « · » to the eye, a comma to a screen reader. */
function Dot() {
  return (
    <>
      <span aria-hidden> · </span>
      <span className="sr-only">, </span>
    </>
  );
}

/**
 * Where an alternative came from: under its source, the revision's number is enough; on its own,
 * the scenario's name too, or that the revision is gone.
 */
function OriginLine({
  scenario,
  hangs,
  shared,
}: {
  scenario: PortfolioScenario;
  hangs: boolean;
  shared: Shared;
}) {
  const t = useTranslations("Project.origin");
  const origin: AlternativeOrigin | undefined = shared.activity.origins.get(scenario.id);
  if (!origin) return null;
  const { revision } = origin;
  const link = (chunks: ReactNode) =>
    revision && (
      <Link
        href={`/revisions/${revision.id}${shared.query}`}
        className="underline decoration-border underline-offset-4 hover:decoration-foreground"
      >
        {chunks}
      </Link>
    );
  let text: ReactNode = t("deleted");
  if (revision && hangs) text = t.rich("fromHere", { number: revision.number, link });
  else if (revision) {
    text = t.rich("from", { scenario: revision.scenarioName, number: revision.number, link });
  }
  return (
    <>
      <Dot />
      <span className="wrap-anywhere">{text}</span>
    </>
  );
}
