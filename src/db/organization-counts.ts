import { and, count, eq, ne } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { PgTable } from "drizzle-orm/pg-core";

import { type Member, memberAccessContext } from "./access";
import { member as membership } from "./auth-schema";
import { categories, people, projects, scenarios } from "./schema";
import { withOrganization } from "./tenant";

// The design system's D-11: what deleting the organization takes, counted before it is asked.
// Structure only, no money, so it reads the same with or without rate access (ADR 0005).
// A snapshot when the page loads: a row added before the delete is deleted too, counted or not.

export type OrganizationCounts = {
  projects: number;
  scenarios: number;
  people: number;
  categories: number;
  /** Members besides the account that asks: they lose their access. */
  otherMembers: number;
};

/** How many projects, scenarios, people, categories and other members the organization has. */
export async function countOrganization(
  db: NodePgDatabase,
  member: Member,
): Promise<OrganizationCounts> {
  const tenant = await withOrganization(db, memberAccessContext(member), async (tx) => {
    // RLS limits each count to the member's organization.
    const total = async (table: PgTable) =>
      (await tx.select({ rows: count() }).from(table))[0]?.rows ?? 0;
    return {
      projects: await total(projects),
      scenarios: await total(scenarios),
      people: await total(people),
      categories: await total(categories),
    };
  });
  // auth.member has no RLS: the filter names the organization.
  const [others] = await db
    .select({ rows: count() })
    .from(membership)
    .where(
      and(
        eq(membership.organizationId, member.organizationId),
        ne(membership.userId, member.userId),
      ),
    );
  return { ...tenant, otherMembers: others?.rows ?? 0 };
}
