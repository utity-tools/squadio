import { FolderIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { riskOf, standingOf } from "@/lib/lists/projects";
import {
  type ProjectMargin,
  type Portfolio,
  type PortfolioProject,
  categoryNames,
  projectMargin,
  shownScenario,
} from "@/lib/portfolio/portfolio";
import { cn } from "@/lib/utils";

import { MarginFigure, MarginState, ShownScenarioName } from "./margin";
import { type ListedProject, ProjectsBrowser } from "./projects-browser";

/**
 * The projects page's list (ADR 0017, GitHub's issues): each row is drawn here, on the server,
 * and the browser only searches, filters and orders them.
 */
export function ProjectsList({ portfolio, label }: { portfolio: Portfolio; label: string }) {
  const t = useTranslations("Projects");
  const nameOf = categoryNames(portfolio);
  const { rateAccess } = portfolio;
  const projects: ListedProject[] = portfolio.projects.map((project) => {
    const margin = rateAccess ? projectMargin(project, nameOf) : null;
    return {
      id: project.id,
      name: project.name,
      client: project.client,
      undecided: !project.scenarios.some((scenario) => scenario.chosen),
      standing: standingOf(margin),
      risk: riskOf(margin),
      row: <ProjectRow project={project} margin={margin} rateAccess={rateAccess} />,
    };
  });

  return (
    <div className="flex flex-col gap-3">
      <ProjectsBrowser projects={projects} rateAccess={rateAccess} label={label} />
      <p className="text-small text-muted-foreground">
        {rateAccess ? t("note") : t("noRatesNote")}
      </p>
    </div>
  );
}

/**
 * One project on the lists' grid (I-03): its icon, name and client, the scenario that speaks for it
 * and, with rate access only, its margin and status at the end. Narrow, the last two go below.
 */
export function ProjectRow({
  project,
  margin,
  rateAccess,
}: {
  project: PortfolioProject;
  margin: ProjectMargin | null;
  rateAccess: boolean;
}) {
  const t = useTranslations("Projects");
  const header = useTranslations("ScenarioHeader");

  return (
    <div className="@container transition-colors duration-(--duration-fast) ease-snappy hover:bg-subtle motion-reduce:transition-none">
      <div
        data-slot="list-row"
        className={cn(
          "grid grid-cols-[1rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 px-4 py-3",
          rateAccess
            ? "@2xl:grid-cols-[1rem_minmax(0,1fr)_12rem_11rem]"
            : "@2xl:grid-cols-[1rem_minmax(0,1fr)_12rem]",
        )}
      >
        <FolderIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <Link
            href={`/projects/${project.id}`}
            className="tap-area w-fit font-semibold wrap-anywhere text-foreground underline-offset-2 hover:underline"
          >
            {project.name}
          </Link>
          <span className="text-small text-muted-foreground">
            {t("meta", {
              client: project.client,
              pricingModel: header(`pricingModels.${project.pricingModel}`),
            })}
          </span>
        </div>
        <span className="col-start-2 min-w-0 text-small @2xl:col-start-auto">
          <ShownScenarioName shown={shownScenario(project)} />
        </span>
        {rateAccess && margin && (
          <span className="col-start-2 flex flex-wrap items-center gap-x-2 gap-y-1 @2xl:col-start-auto @2xl:flex-col @2xl:items-end @2xl:gap-0.5 @2xl:text-end">
            <span className="font-semibold whitespace-nowrap tabular-nums">
              <MarginFigure margin={margin} />
            </span>
            <MarginState margin={margin} />
          </span>
        )}
      </div>
    </div>
  );
}
