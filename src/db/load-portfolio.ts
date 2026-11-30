import { asc } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { z } from "zod";

import { categoryOccupancy } from "@/lib/bench/category-occupancy";
import { occupancy } from "@/lib/bench/occupancy";
import { bookedBy, membersOf } from "@/lib/revisions/chosen-revision";
import type { Portfolio, PortfolioProject, PortfolioScenario } from "@/lib/portfolio/portfolio";
import type { Member } from "@/lib/scenarios/change";
import { type ScenarioBasis, scenarioView } from "@/lib/scenarios/scenario-view";

import { chosenRevisionOf, readChosenMoney, readChosenRevisions } from "./chosen-revisions";
import { type MoneyRows, engineBasis, plannedPeriodOf } from "./scenario-basis";
import {
  assignments,
  categories,
  categoryRates,
  config,
  costConfig,
  extraCosts,
  people,
  projectPricing,
  projects,
  scenarios,
} from "./schema";
import { type AccessContext, type TenantTransaction, withOrganization } from "./tenant";

// docs/domain.md, "The organization at a glance": every project of the organization with its
// scenarios, each costed by `scenarioView` over the basis the scenario page builds, so Inicio and
// the editor never disagree. A handful of queries for the whole organization, never one per
// scenario. Without rate access no restricted table is read, so no money can come out.

/** The rows everyone reads. */
async function readStructure(tx: TenantTransaction) {
  return {
    projects: await tx
      .select({
        id: projects.id,
        name: projects.name,
        client: projects.client,
        pricingModel: projects.pricingModel,
        plannedStart: projects.plannedStart,
        plannedEnd: projects.plannedEnd,
        description: projects.description,
      })
      .from(projects)
      .orderBy(asc(projects.name), asc(projects.id)),
    scenarios: await tx
      .select({
        id: scenarios.id,
        projectId: scenarios.projectId,
        name: scenarios.name,
        chosen: scenarios.chosen,
        derivedFromRevisionId: scenarios.derivedFromRevisionId,
        derivedAt: scenarios.derivedAt,
      })
      .from(scenarios)
      .orderBy(asc(scenarios.name), asc(scenarios.id)),
    team: await tx
      .select({
        id: assignments.id,
        scenarioId: assignments.scenarioId,
        projectRole: assignments.projectRole,
        categoryId: assignments.categoryId,
        personId: assignments.personId,
        reportsTo: assignments.reportsTo,
        weeklyHours: assignments.weeklyHours,
        allocation: assignments.allocation,
        startDate: assignments.startDate,
        endDate: assignments.endDate,
      })
      .from(assignments)
      .orderBy(asc(assignments.startDate), asc(assignments.id)),
    people: await tx
      .select({
        id: people.id,
        name: people.name,
        categoryId: people.categoryId,
        weeklyHours: people.weeklyHours,
        active: people.active,
      })
      .from(people)
      .orderBy(asc(people.name), asc(people.id)),
    categories: await tx
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .orderBy(asc(categories.name), asc(categories.id)),
    config: (
      await tx
        .select({
          netAnnualHours: config.netAnnualHours,
          defaultWeeklyHours: config.defaultWeeklyHours,
        })
        .from(config)
    )[0],
  };
}

/** The restricted rows of every scenario: read only with rate access (ADR 0005). */
async function readMoney(tx: TenantTransaction) {
  return {
    costConfig: (
      await tx
        .select({
          overhead: costConfig.overhead,
          buffer: costConfig.buffer,
          targetMargin: costConfig.targetMargin,
        })
        .from(costConfig)
    )[0],
    pricing: await tx
      .select({
        projectId: projectPricing.projectId,
        price: projectPricing.price,
        overhead: projectPricing.overhead,
        buffer: projectPricing.buffer,
      })
      .from(projectPricing),
    extraCosts: await tx
      .select({
        id: extraCosts.id,
        scenarioId: extraCosts.scenarioId,
        label: extraCosts.label,
        kind: extraCosts.kind,
        amount: extraCosts.amount,
        percentage: extraCosts.percentage,
        base: extraCosts.base,
        startDate: extraCosts.startDate,
        endDate: extraCosts.endDate,
      })
      .from(extraCosts)
      .orderBy(asc(extraCosts.id)),
    rates: await tx
      .select({
        categoryId: categoryRates.categoryId,
        grossAnnualSalaryCents: categoryRates.grossAnnualSalary,
        socialSecurityBasisPoints: categoryRates.socialSecurity,
        otherYearlyCostsCents: categoryRates.otherYearlyCosts,
        manualCostPerHourCents: categoryRates.manualCostPerHour,
        sellRateCents: categoryRates.sellRate,
      })
      .from(categoryRates),
  };
}

type Money = Awaited<ReturnType<typeof readMoney>>;

/** One scenario's money rows, out of the organization's. */
function moneyOf(money: Money, projectId: string, scenarioId: string): MoneyRows {
  const pricing = money.pricing.find((row) => row.projectId === projectId);
  return {
    costConfig: money.costConfig,
    ...(pricing && { pricing }),
    extraCosts: money.extraCosts.filter((row) => row.scenarioId === scenarioId),
    rates: money.rates,
  };
}

/**
 * The organization's projects and their scenarios, costed with its current values, or shown as
 * a chosen scenario's revision stored them (docs/domain.md, "Choosing a revision"), with each category's occupancy on `today` (`YYYY-MM-DD`, the
 * page passes Madrid's). Without rate access, no price and no scenario's money.
 */
export async function loadPortfolio(
  db: NodePgDatabase,
  context: AccessContext,
  today: string,
): Promise<Portfolio> {
  const day = z.iso.date().parse(today);
  return withOrganization(db, context, (tx) => portfolioIn(tx, context, day));
}

/** One project, with the organization's categories, which name what a pending margin misses. */
export type LoadedProject = { project: PortfolioProject; categories: Portfolio["categories"] };

/**
 * One project of the organization, costed as `loadPortfolio` costs it, or null when the
 * organization has no project with that id. Throws a ZodError on an id that is not a UUID.
 */
export async function loadProject(
  db: NodePgDatabase,
  context: AccessContext,
  projectIdInput: string,
  today: string,
): Promise<LoadedProject | null> {
  const projectId = z.uuid().parse(projectIdInput);
  const day = z.iso.date().parse(today);
  return withOrganization(db, context, async (tx) => {
    const { projects, categories } = await portfolioIn(tx, context, day, projectId);
    const [project] = projects;
    return project ? { project, categories } : null;
  });
}

/**
 * The portfolio inside a tenant transaction: every project, or only `projectId`'s. The rows read
 * are the organization's either way; only the scenarios shown are costed.
 */
async function portfolioIn(
  tx: TenantTransaction,
  context: AccessContext,
  day: string,
  projectId?: string,
): Promise<Portfolio> {
  const structure = await readStructure(tx);
  const money = context.rateAccess ? await readMoney(tx) : null;
  const chosen = new Map(
    (await readChosenRevisions(tx)).map((row) => [row.scenarioId, row] as const),
  );
  const chosenMoney = money
    ? await readChosenMoney(
        tx,
        [...chosen.values()].map((row) => row.revisionId),
      )
    : null;

  // Occupancy holds no money, so everyone reads it (domain, "How busy a person is"): the teams of
  // the chosen scenarios' revisions.
  const busy = occupancy(
    [...chosen.values()].flatMap((row) => bookedBy(row.open)),
    day,
  );
  const roster = structure.people.map((person) => ({
    ...person,
    occupancy: busy.get(person.id) ?? 0,
  }));

  const costed = (
    project: (typeof structure.projects)[number],
    scenario: (typeof structure.scenarios)[number],
  ): PortfolioScenario => {
    if (!structure.config) throw new Error("The organization has no config");
    // A chosen scenario shows its revision, team included. Only a chosen scenario has one (the
    // validated `scenarios_chosen_revision_check`).
    const revision = chosen.get(scenario.id);
    const saved: Member[] = structure.team
      .filter((member) => member.scenarioId === scenario.id)
      .map((member) => ({
        id: member.id,
        projectRole: member.projectRole,
        categoryId: member.categoryId,
        personId: member.personId,
        reportsTo: member.reportsTo,
        weeklyHours: member.weeklyHours,
        allocation: member.allocation,
        startDate: member.startDate,
        endDate: member.endDate,
      }));
    const team = revision ? membersOf(revision.open) : saved;
    const own = money && moneyOf(money, project.id, scenario.id);
    const plannedPeriod = plannedPeriodOf(project);
    const engine = engineBasis(
      { pricingModel: project.pricingModel, config: structure.config, plannedPeriod },
      own,
      roster,
    );
    const basis: ScenarioBasis = {
      project: {
        id: project.id,
        name: project.name,
        client: project.client,
        pricingModel: project.pricingModel,
        plannedPeriod,
        description: project.description,
      },
      scenario: { name: scenario.name, chosen: scenario.chosen, otherChosen: null },
      categories: structure.categories,
      people: roster,
      defaultWeeklyHours: structure.config.defaultWeeklyHours,
      // The portfolio costs scenarios; it shows no weekly load.
      commitments: [],
      engine,
      ...(revision && {
        chosenRevision: chosenRevisionOf(
          revision,
          chosenMoney,
          engine.rateAccess && money?.costConfig
            ? {
                targetMarginBasisPoints: money.costConfig.targetMargin,
                smallCategories: engine.smallCategories,
              }
            : null,
        ),
      }),
    };
    const view = scenarioView(basis, team);
    const people = team.filter((member) => member.personId !== null).length;
    const base = {
      id: scenario.id,
      name: scenario.name,
      chosen: scenario.chosen,
      revisionId: revision?.revisionId ?? null,
      derivedFromRevisionId: scenario.derivedFromRevisionId,
      alternative: scenario.derivedAt !== null,
      people,
      openRoles: team.length - people,
    };
    if (!view.rateAccess) {
      return { ...base, effectiveHours: view.hours.effective, money: null };
    }
    const { result } = view;
    return {
      ...base,
      effectiveHours: result.hours.effective,
      money: {
        netMarginCents: result.netMarginCents,
        netMarginBasisPoints: result.netMarginBasisPoints,
        marginStatus: result.marginStatus,
        warnings: result.warnings,
        // A new planned period moves them, but not a chosen scenario's: its revision keeps the
        // period it was made with (docs/domain.md, "Planned period").
        undatedRecurringCosts: (revision ? [] : (own?.extraCosts ?? []))
          .filter((extra) => extra.kind === "recurring" && extra.startDate === null)
          .map(({ id, label }) => ({ id, label })),
      },
    };
  };

  return {
    rateAccess: context.rateAccess,
    projects: structure.projects
      .filter((project) => projectId === undefined || project.id === projectId)
      .map((project) => ({
        id: project.id,
        name: project.name,
        client: project.client,
        pricingModel: project.pricingModel,
        description: project.description,
        plannedPeriod: plannedPeriodOf(project),
        price: money && {
          cents: money.pricing.find((row) => row.projectId === project.id)?.price ?? null,
        },
        scenarios: structure.scenarios
          .filter((scenario) => scenario.projectId === project.id)
          .map((scenario) => costed(project, scenario)),
      })),
    categories: structure.categories,
    anyCategoryCosted: money && money.rates.length > 0,
    activePeople: structure.people.filter((person) => person.active).length,
    occupancy: categoryOccupancy(structure.categories, structure.people, busy),
  };
}
