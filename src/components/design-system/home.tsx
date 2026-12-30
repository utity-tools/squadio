"use client";

import { useTranslations } from "next-intl";

import { OccupancyPanel, ProjectsPanel } from "@/components/dashboard/dashboard";
import { FirstSteps } from "@/components/dashboard/first-steps";
import { PersonRow } from "@/components/people/person-row";
import { PersonSheet } from "@/components/people/person-sheet";
import { CategoryCosts } from "@/components/projects/category-costs";
import { NewScenarioButton } from "@/components/projects/new-scenario-button";
import { ProjectActivity } from "@/components/projects/project-activity";
import { ProjectScenarios } from "@/components/projects/project-scenarios";
import { ProjectRow } from "@/components/projects/projects-list";
import { Button } from "@/components/ui/button";
import { DecisionBox } from "@/components/ui/decision-box";
import { ListRows } from "@/components/ui/list-rows";
import { categoryNames, projectMargin } from "@/lib/portfolio/portfolio";

import { Doc } from "./doc";
import { CATEGORIES, CHOSEN_REVISION, PORTAL_ACTIVITY, usePortfolio } from "./portfolio-sample";
import { Still } from "./still";

// The app's own pieces, on an organization of three projects.

const useSay = () => useTranslations("DesignSystem.samples.home");

export function Cards() {
  const portfolio = usePortfolio();
  return (
    <Doc id="cards">
      <Still>
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <ProjectsPanel portfolio={portfolio} />
          <OccupancyPanel occupancy={portfolio.occupancy} />
        </div>
      </Still>
    </Doc>
  );
}

export function Steps() {
  const portfolio = usePortfolio();
  return (
    <Doc id="first-steps">
      <Still>
        {/* Its categories cost already, and nobody added yet. */}
        <FirstSteps
          portfolio={{ ...portfolio, projects: [], activePeople: 0 }}
          newProject={{ next: null, later: null }}
        />
      </Still>
    </Doc>
  );
}

const person = (
  id: string,
  name: string,
  categoryId: string,
  weeklyHours: number,
  occupancy: number,
  rest: { area?: string; active?: boolean } = {},
) => ({ id, name, categoryId, weeklyHours, occupancy, area: null, active: true, ...rest });

export function Rows() {
  const t = useSay();
  const portfolio = usePortfolio();
  const nameOf = categoryNames(portfolio);
  const people = [
    person("marc", "Marc Oliva", "senior", 40, 80, { area: t("platform") }),
    person("ines", "Inés Prado", "frontend", 30, 120),
    person("pau", "Pau Vidal", "junior", 40, 0, { active: false }),
  ];
  return (
    <Doc id="list-rows">
      <Still>
        <ListRows framed aria-label={t("projects")}>
          {portfolio.projects.map((project) => (
            <li key={project.id}>
              <ProjectRow project={project} margin={projectMargin(project, nameOf)} rateAccess />
            </li>
          ))}
        </ListRows>
        <ListRows framed aria-label={t("people")}>
          {people.map((each) => (
            <li key={each.id}>
              <PersonRow
                person={each}
                category={nameOf(each.categoryId)}
                small={each.categoryId === "frontend"}
                action={
                  <PersonSheet
                    action={async (_, form) => ({
                      saved: String(form.get("name")),
                      error: null,
                      errors: {},
                    })}
                    categories={CATEGORIES}
                    rates={null}
                    defaultWeeklyHours={40}
                    person={each}
                  />
                }
              />
            </li>
          ))}
        </ListRows>
      </Still>
    </Doc>
  );
}

export function Scenarios() {
  const { portal } = usePortfolio();
  return (
    <Doc id="scenario-rows">
      <Still>
        {/* Comparing leads nowhere here, a new scenario is taken and forgotten, and duplicating is
            refused, since it would open the copy. */}
        <div onSubmit={(event) => event.preventDefault()}>
          <ProjectScenarios
            project={portal}
            categories={CATEGORIES}
            rateAccess
            activity={PORTAL_ACTIVITY}
            compare={{ action: "#scenario-rows" }}
            duplicate={async () => ({ ok: false, reason: "failed" })}
            action={
              <NewScenarioButton
                action={async () => ({ error: null })}
                projectId={portal.id}
                hasCategories
              />
            }
          />
        </div>
      </Still>
    </Doc>
  );
}

const rate = (grossAnnualSalaryCents: number, sellRateCents: number) => ({
  grossAnnualSalaryCents,
  socialSecurityBasisPoints: 3200,
  otherYearlyCostsCents: 250_000,
  manualCostPerHourCents: null,
  sellRateCents,
});
const RATES = [rate(4_200_000, 8000), rate(3_450_000, 6500), null];

/** Three seniors and three juniors, and two people behind the frontend's cost. */
const HEADCOUNT = ["senior", "senior", "senior", "frontend", "frontend"]
  .concat(["junior", "junior", "junior"])
  .map((categoryId, index) => ({ id: String(index), categoryId, active: true }));

export function Costs() {
  return (
    <Doc id="categories">
      <Still>
        <CategoryCosts
          netAnnualHours={1550}
          categories={CATEGORIES.map((category, index) => ({
            ...category,
            rate: RATES[index] ?? null,
          }))}
          people={HEADCOUNT}
          pricingModel="fixed"
          action={async (_, form) => ({ saved: String(form.get("name")), error: null, errors: {} })}
        />
      </Still>
    </Doc>
  );
}

export function Activity() {
  const { portal } = usePortfolio();
  const [planA, alternative, planB] = portal.scenarios;
  const { running, origins } = PORTAL_ACTIVITY;
  return (
    <Doc id="activity">
      <Still>
        <div className="max-w-standalone">
          <ProjectActivity
            anonymous="visitor"
            activity={{
              more: false,
              events: [
                ...[...origins.values()].map((origin) => ({
                  kind: "origin" as const,
                  at: origin.derivedAt,
                  origin: { ...origin, scenario: alternative! },
                })),
                {
                  kind: "revision",
                  at: running.madeAt,
                  revision: {
                    ...CHOSEN_REVISION,
                    madeAt: running.madeAt,
                    reason: "chosen",
                    author: "Lucía Ferrer",
                    chosen: true,
                    scenario: planA!,
                  },
                },
                {
                  kind: "revision",
                  at: new Date("2026-11-25T11:10:00.000Z"),
                  revision: {
                    id: "portal-b-1",
                    number: 1,
                    madeAt: new Date("2026-11-25T11:10:00.000Z"),
                    reason: "saved",
                    author: "Inés Prado",
                    chosen: false,
                    scenario: planB!,
                  },
                },
              ],
            }}
          />
        </div>
      </Still>
    </Doc>
  );
}

export function Origin() {
  const t = useSay();
  return (
    <Doc id="origin">
      <div className="grid gap-4 xl:grid-cols-2">
        <DecisionBox
          tone="alternative"
          title={t("alternativeToReview")}
          detail={t("marcProposedItFromPlan")}
          actions={
            <>
              <Button size="sm" variant="outline">
                {t("compare2")}
              </Button>
              <Button size="sm">{t("chooseScenario")}</Button>
            </>
          }
        />
        <DecisionBox
          tone="draft"
          title={t("revision1ReadOnly")}
          detail={t("lucASavedItOn")}
          actions={
            <>
              <Button size="sm" variant="outline">
                {t("seeRevision2")}
              </Button>
              <Button size="sm">{t("chooseThisRevision")}</Button>
            </>
          }
        />
        <DecisionBox
          tone="chosen"
          title={t("revision2TheChosenOne")}
          detail={t("itIsCustomerPortalsCommitment")}
          actions={
            <Button size="sm" variant="outline">
              {t("proposeAlternative")}
            </Button>
          }
        />
        <DecisionBox
          tone="draft"
          title={t("revisionWithoutATeam")}
          detail={t("itWasSavedEmptyIt")}
          actions={
            <Button size="sm" variant="outline">
              {t("openTheScenario")}
            </Button>
          }
        />
      </div>
    </Doc>
  );
}
