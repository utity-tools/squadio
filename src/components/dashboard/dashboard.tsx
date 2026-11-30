import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";

import { ProjectRow } from "@/components/projects/projects-list";
import { Button } from "@/components/ui/button";
import { Panel, PanelTitle } from "@/components/ui/panel";
import { Link } from "@/i18n/navigation";
import type { CategoryOccupancy } from "@/lib/bench/category-occupancy";
import { firstSteps } from "@/lib/portfolio/first-steps";
import { homeFigures, riskiestProjects } from "@/lib/portfolio/home";
import { type Portfolio, categoryNames, projectMargin } from "@/lib/portfolio/portfolio";
import { cn } from "@/lib/utils";

import { FirstSteps, type NewProjectButtons } from "./first-steps";
import { Inbox } from "./inbox";

// Inicio (ADR 0017; docs/domain.md, "The organization at a glance"): what needs the reader, the
// riskiest projects and today's occupancy, with «Primeros pasos» on top while any is open. Money is
// restricted (ADR 0005): without rate access there is no margin, no status and no correction, not
// even their count. «Editado recientemente» is not here: it needs stored state.

/** How many projects Inicio lists; «Ver todos» leads to the rest. */
const SHOWN_PROJECTS = 5;

type DashboardProps = {
  portfolio: Portfolio;
  /** The organization's name, as its top bar shows it. */
  organization: string;
  /** Today in Madrid, `YYYY-MM-DD`: the day occupancy is measured on. */
  today: string;
  /** Whether the reader may choose a scenario. */
  canDecide: boolean;
  /** «Nuevo proyecto», for those who may create one. */
  newProject?: NewProjectButtons;
};

export function Dashboard({
  portfolio,
  organization,
  today,
  canDecide,
  newProject,
}: DashboardProps) {
  const t = useTranslations("Dashboard");
  const format = useFormatter();

  if (portfolio.projects.length === 0) {
    return (
      <DashboardEmpty portfolio={portfolio} organization={organization} newProject={newProject} />
    );
  }
  const figures = homeFigures(portfolio);
  // Noon UTC, formatted in UTC: the calendar day as Madrid has it, whatever the server's zone. The
  // weekday apart, so Spanish reads «jueves, 5 nov 2026» rather than «5 de nov de 2026».
  const day = new Date(`${today}T12:00:00Z`);
  const weekday = format.dateTime(day, { weekday: "long", timeZone: "UTC" });
  const date = format.dateTime(day, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="text-[26px] font-semibold tracking-tight">{t("title")}</h1>
          <p className="text-muted-foreground">
            {t("summaryLine", {
              organization,
              weekday,
              date,
              projects: figures.projects,
              chosen: figures.withChosen,
              people: figures.activePeople,
            })}
          </p>
        </div>
        {newProject ? (
          // While a step is open, its action is the page's primary one.
          firstSteps(portfolio).every(({ done }) => done) ? (
            newProject.next
          ) : (
            newProject.later
          )
        ) : (
          <Button asChild variant="outline">
            <Link href="/projects">{t("seeProjects")}</Link>
          </Button>
        )}
      </div>
      {newProject && <FirstSteps portfolio={portfolio} newProject={newProject} />}
      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[2_1_min(560px,100%)] flex-col gap-5">
          <Inbox portfolio={portfolio} canDecide={canDecide} />
          <ProjectsPanel portfolio={portfolio} />
        </div>
        {portfolio.occupancy.length > 0 && <OccupancyPanel occupancy={portfolio.occupancy} />}
      </div>
    </>
  );
}

function ProjectsPanel({ portfolio }: { portfolio: Portfolio }) {
  const t = useTranslations("Dashboard");
  const list = useTranslations("Projects");
  const titleId = useId();
  const nameOf = categoryNames(portfolio);

  return (
    <Panel aria-labelledby={titleId}>
      <div className="flex items-center justify-between gap-3">
        <PanelTitle id={titleId}>{t("projects")}</PanelTitle>
        <Link
          href="/projects"
          className="text-[13px] text-brand-text underline underline-offset-2 hover:text-foreground"
        >
          {t("seeAll")}
        </Link>
      </div>
      <ul aria-label={t("projects")} className="divide-y overflow-hidden rounded-[12px] border">
        {riskiestProjects(portfolio, SHOWN_PROJECTS).map((project) => (
          <li key={project.id}>
            <ProjectRow
              project={project}
              margin={projectMargin(project, nameOf)}
              rateAccess={portfolio.rateAccess}
            />
          </li>
        ))}
      </ul>
      <p className="text-[13px] text-muted-foreground">
        {portfolio.rateAccess ? list("note") : list("noRatesNote")}
      </p>
    </Panel>
  );
}

function OccupancyPanel({ occupancy }: { occupancy: CategoryOccupancy[] }) {
  const t = useTranslations("Dashboard.occupancy");
  const format = useFormatter();
  const titleId = useId();

  return (
    <Panel aria-labelledby={titleId} className="flex-[1_1_300px]">
      <PanelTitle id={titleId}>{t("title")}</PanelTitle>
      <p className="rounded-lg bg-muted px-2.5 py-2 text-xs text-muted-foreground">{t("note")}</p>
      <ul className="flex flex-col gap-2.5 text-[13px]">
        {occupancy.map(({ category, percent }) => (
          <li
            key={category.id}
            className="grid grid-cols-[minmax(0,9rem)_1fr_3.5rem] items-center gap-3"
          >
            <span className="wrap-anywhere">{category.name}</span>
            <span aria-hidden className="h-2 overflow-hidden rounded-sm bg-muted">
              {/* Past 100% the person is over-allocated (rule c): the bar is full, in warning. */}
              <span
                data-slot="occupancy-bar"
                className={cn(
                  "block h-full rounded-sm bg-muted-foreground",
                  percent > 100 && "bg-status-warn",
                )}
                style={{ width: `${Math.min(percent, 100)}%` }}
              />
            </span>
            <span className="text-right tabular-nums">
              {format.number(percent / 100, { style: "percent" })}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** An organization without projects: «Primeros pasos», or board 04's «Qué verás aquí». */
function DashboardEmpty({
  portfolio,
  organization,
  newProject,
}: Pick<DashboardProps, "portfolio" | "organization" | "newProject">) {
  const t = useTranslations("Dashboard");
  const titleId = useId();

  return (
    <>
      <div className="flex min-w-0 flex-col gap-0.5">
        <h1 className="text-[26px] font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">{t("empty.subtitle", { organization })}</p>
      </div>
      {newProject ? (
        <FirstSteps portfolio={portfolio} newProject={newProject} />
      ) : (
        <Panel aria-labelledby={titleId} className="max-w-xl bg-muted shadow-none">
          <PanelTitle id={titleId}>{t("empty.title")}</PanelTitle>
          <p>
            {portfolio.rateAccess ? t("empty.description") : t("empty.descriptionWithoutRates")}
          </p>
        </Panel>
      )}
    </>
  );
}
