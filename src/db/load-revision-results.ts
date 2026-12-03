import { and, desc, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import type { StoredResult } from "@/lib/revisions/revision-margins";
import { restrictedPartSchema } from "@/lib/revisions/snapshot";

import { scenarioRevisionMoney, scenarioRevisions } from "./schema";
import { type AccessContext, withOrganization } from "./tenant";

// docs/domain.md, "A scenario's revisions, side by side": the history's figures are each
// revision's stored result, from its restricted part. Only rate access reads it, which the database
// enforces too (ADR 0005); without it the history shows no figure, so nothing is read.

/** A scenario's revisions' stored results, newest first; none without rate access or for another's. */
export function loadRevisionResults(
  db: NodePgDatabase,
  context: AccessContext,
  scenarioId: string,
): Promise<StoredResult[]> {
  if (!context.rateAccess) return Promise.resolve([]);
  return withOrganization(db, context, async (tx) => {
    const rows = await tx
      .select({
        id: scenarioRevisions.id,
        number: scenarioRevisions.number,
        restrictedPart: scenarioRevisionMoney.restrictedPart,
      })
      .from(scenarioRevisions)
      .innerJoin(
        scenarioRevisionMoney,
        and(
          eq(scenarioRevisionMoney.organizationId, scenarioRevisions.organizationId),
          eq(scenarioRevisionMoney.revisionId, scenarioRevisions.id),
        ),
      )
      .where(eq(scenarioRevisions.scenarioId, scenarioId))
      .orderBy(desc(scenarioRevisions.number));
    return rows.map(({ id, number, restrictedPart }) => ({
      id,
      number,
      result: restrictedPartSchema.parse(restrictedPart).result,
    }));
  });
}
