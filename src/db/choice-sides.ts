import { and, eq, isNotNull } from "drizzle-orm";

import { type ChoiceSide, revisionSide } from "@/lib/revisions/choice-side";
import { restrictedPartSchema } from "@/lib/revisions/snapshot";

import { costConfig, scenarioRevisionMoney, scenarioRevisions, scenarios } from "./schema";
import type { TenantTransaction } from "./tenant";

// docs/domain.md, "Choosing a revision", «The two face to face»: the revision that leaves and the
// one that enters, each with its stored net margin and its status against today's target. Both
// come from restricted tables (ADR 0005), so without rate access the database returns neither and
// these read nothing: they fail closed, whatever the caller checked before.

/** The organization's current target margin, or null when the database hides it. */
async function targetMarginIn(tx: TenantTransaction): Promise<number | null> {
  const [config] = await tx.select({ targetMargin: costConfig.targetMargin }).from(costConfig);
  return config?.targetMargin ?? null;
}

/**
 * A revision of the transaction's organization as a side of a choice, with its scenario's name
 * today; null when it does not exist or its money is hidden (no rate access).
 */
export async function revisionSideIn(
  tx: TenantTransaction,
  revisionId: string,
): Promise<ChoiceSide | null> {
  const [row] = await tx
    .select({
      number: scenarioRevisions.number,
      scenarioId: scenarios.id,
      scenarioName: scenarios.name,
      restricted: scenarioRevisionMoney.restrictedPart,
    })
    .from(scenarioRevisions)
    .innerJoin(scenarios, eq(scenarios.id, scenarioRevisions.scenarioId))
    .innerJoin(scenarioRevisionMoney, eq(scenarioRevisionMoney.revisionId, scenarioRevisions.id))
    .where(eq(scenarioRevisions.id, revisionId));
  if (!row) return null;
  const target = await targetMarginIn(tx);
  if (target === null) return null;
  return revisionSide(
    {
      scenario: { id: row.scenarioId, name: row.scenarioName },
      number: row.number,
      restricted: restrictedPartSchema.parse(row.restricted),
    },
    target,
  );
}

/**
 * The project's chosen revision as the side that leaves: null when the project has no chosen
 * scenario, when it is `entering` itself (choosing it would change nothing), or when its money is
 * hidden (no rate access).
 */
export async function chosenSideIn(
  tx: TenantTransaction,
  projectId: string,
  entering?: string,
): Promise<ChoiceSide | null> {
  const [chosen] = await tx
    .select({ revisionId: scenarios.chosenRevisionId })
    .from(scenarios)
    .where(
      and(
        eq(scenarios.projectId, projectId),
        eq(scenarios.chosen, true),
        isNotNull(scenarios.chosenRevisionId),
      ),
    );
  if (!chosen?.revisionId || chosen.revisionId === entering) return null;
  return revisionSideIn(tx, chosen.revisionId);
}
