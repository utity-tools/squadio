import { eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { z } from "zod";

import { copyName } from "@/lib/scenarios/duplicate";

import type { CopySuffix } from "./duplicate-scenario";
import { scenarioRevisions, scenarios } from "./schema";
import { type AccessContext, withOrganization } from "./tenant";

// docs/domain.md, "Derived alternative": the name «Proponer alternativa» would give its draft, for
// the confirmation to say before anything is written. Read as writeAlternative names it: the
// scenario's name in the revision's open part, numbered past the names its project has. Open data,
// so it reads the same with or without rate access. The write names it again, under the project's
// lock, so a scenario made in between moves the number on.

/**
 * The name an alternative of revision `revisionIdInput` would have now, or null when the context's
 * organization has no such revision. Throws a ZodError on an id that is not a UUID.
 */
export async function loadAlternativeName(
  db: NodePgDatabase,
  context: AccessContext,
  revisionIdInput: string,
  suffix: CopySuffix,
): Promise<string | null> {
  const revisionId = z.uuid().parse(revisionIdInput);
  return withOrganization(db, context, async (tx) => {
    const [revision] = await tx
      .select({
        projectId: scenarios.projectId,
        scenarioName: sql<string>`${scenarioRevisions.openPart} ->> 'scenarioName'`,
      })
      .from(scenarioRevisions)
      .innerJoin(scenarios, eq(scenarios.id, scenarioRevisions.scenarioId))
      .where(eq(scenarioRevisions.id, revisionId));
    if (!revision) return null;
    const siblings = await tx
      .select({ name: scenarios.name })
      .from(scenarios)
      .where(eq(scenarios.projectId, revision.projectId));
    return copyName(
      revision.scenarioName,
      siblings.map(({ name }) => name),
      suffix,
    );
  });
}
