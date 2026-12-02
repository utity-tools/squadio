import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { z } from "zod";

import { ACTIVITY_LIMIT, type Activity, projectActivity } from "@/lib/portfolio/project-activity";

import { user } from "./auth-schema";
import type { AlternativeOrigin } from "./load-alternative-origin";
import type { RevisionLine } from "./load-revisions";
import { scenarioRevisions, scenarios } from "./schema";
import { type AccessContext, withOrganization } from "./tenant";

// docs/domain.md, "The project page": what happened on a project, in two queries however many
// scenarios it has. Who, what and when are open data, so it reads the same with or without rate
// access; it never reads a revision's restricted part.

type ScenarioName = { id: string; name: string };

export type ProjectActivity = Activity<
  RevisionLine & { scenario: ScenarioName },
  AlternativeOrigin & { scenario: ScenarioName }
> & {
  /** The revision the chosen scenario points at, however old; null when none is chosen. */
  running: Pick<RevisionLine, "id" | "number" | "madeAt"> | null;
  /** Where each alternative of the project came from, by its scenario's id. */
  origins: ReadonlyMap<string, AlternativeOrigin>;
};

/**
 * A project's activity in the context's organization; nothing for another's. Throws a ZodError on
 * an id that is not a UUID.
 */
export async function loadProjectActivity(
  db: NodePgDatabase,
  context: AccessContext,
  projectIdInput: string,
): Promise<ProjectActivity> {
  const projectId = z.uuid().parse(projectIdInput);
  return withOrganization(db, context, async (tx) => {
    const chosen = sql<boolean>`coalesce(${scenarios.chosenRevisionId} = ${scenarioRevisions.id}, false)`;
    const revisions = await tx
      .select({
        id: scenarioRevisions.id,
        number: scenarioRevisions.number,
        madeAt: scenarioRevisions.madeAt,
        reason: scenarioRevisions.reason,
        author: user.name,
        chosen,
        scenario: { id: scenarios.id, name: scenarios.name },
      })
      .from(scenarioRevisions)
      .innerJoin(scenarios, eq(scenarios.id, scenarioRevisions.scenarioId))
      .leftJoin(user, eq(user.id, scenarioRevisions.authorId))
      .where(eq(scenarios.projectId, projectId))
      // The chosen revision first, whatever its age, then the newest: one more than the page
      // lists, so it knows there are more. The id settles revisions of the same instant and number.
      .orderBy(
        desc(chosen),
        desc(scenarioRevisions.madeAt),
        desc(scenarioRevisions.number),
        desc(scenarioRevisions.id),
      )
      .limit(ACTIVITY_LIMIT + 1);

    const rows = await tx
      .select({
        scenario: { id: scenarios.id, name: scenarios.name },
        derivedAt: scenarios.derivedAt,
        author: user.name,
        revisionId: scenarioRevisions.id,
        number: scenarioRevisions.number,
        sourceId: scenarioRevisions.scenarioId,
        scenarioName: sql<string | null>`${scenarioRevisions.openPart} ->> 'scenarioName'`,
      })
      .from(scenarios)
      .leftJoin(scenarioRevisions, eq(scenarioRevisions.id, scenarios.derivedFromRevisionId))
      .leftJoin(user, eq(user.id, scenarios.derivedBy))
      .where(and(eq(scenarios.projectId, projectId), isNotNull(scenarios.derivedAt)))
      .orderBy(desc(scenarios.id));
    // Every alternative, since each one's row says where it came from.
    const origins = rows.flatMap(({ scenario, derivedAt, author, ...from }) => {
      if (!derivedAt) return [];
      const { revisionId: id, number, sourceId: scenarioId, scenarioName } = from;
      const known = id !== null && number !== null && scenarioId !== null && scenarioName !== null;
      const revision = known ? { id, number, scenarioId, scenarioName } : null;
      return [{ scenario, author, derivedAt, revision }];
    });

    const running = revisions.find((revision) => revision.chosen);
    return {
      ...projectActivity(revisions, origins),
      running: running ? { id: running.id, number: running.number, madeAt: running.madeAt } : null,
      origins: new Map(origins.map(({ scenario, ...origin }) => [scenario.id, origin] as const)),
    };
  });
}
