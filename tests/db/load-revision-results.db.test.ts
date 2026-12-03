import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { copyOrganization } from "@/db/copy-organization";
import { deleteOrganizationWithRows } from "@/db/delete-organization";
import { DEMO_IDS, DEMO_ORGANIZATION_ID, seedDemo } from "@/db/demo-seed";
import { loadRevision } from "@/db/load-revision";
import { loadRevisionResults } from "@/db/load-revision-results";
import { saveRevision } from "@/db/save-revision";
import { categoryRates, scenarios } from "@/db/schema";
import { withOrganization } from "@/db/tenant";
import { isDetermined } from "@/lib/costing/calculate-scenario";
import { copyId } from "@/lib/visitors/copy-id";

import { SOME_DAY, appPool, newOrganization } from "./support";

// docs/domain.md, "A scenario's revisions, side by side": with rate access, the history reads each
// revision's stored result from its restricted part; without it, nothing (ADR 0005). Synthetic
// data only.

const app = drizzle(appPool(2));
let organizationId: string;
let other: string;
let scenarioId: string;

const versionOf = (id: string) =>
  withOrganization(app, { organizationId, rateAccess: false }, async (tx) => {
    const [row] = await tx
      .select({ version: scenarios.version })
      .from(scenarios)
      .where(sql`${scenarios.id} = ${id}`);
    return row?.version ?? 1;
  });

beforeAll(async () => {
  await seedDemo(app, SOME_DAY);
  organizationId = await newOrganization(app);
  other = await newOrganization(app);
  for (const id of [organizationId, other]) {
    await app.transaction((tx) => copyOrganization(tx, DEMO_ORGANIZATION_ID, id));
  }
  scenarioId = copyId(DEMO_IDS.guideScenario, organizationId);
  const context = { organizationId, rateAccess: true };
  const maker = { commitSha: null, today: SOME_DAY, authorId: null };
  await saveRevision(app, context, { scenarioId, baseVersion: await versionOf(scenarioId) }, maker);
  // A dearer category between the two, so their results differ.
  await withOrganization(app, context, (tx) =>
    tx
      .update(categoryRates)
      .set({ grossAnnualSalary: sql`${categoryRates.grossAnnualSalary} + 100000` }),
  );
  await saveRevision(app, context, { scenarioId, baseVersion: await versionOf(scenarioId) }, maker);
});

afterAll(async () => {
  for (const id of [organizationId, other]) {
    await app.transaction((tx) => deleteOrganizationWithRows(tx, id));
  }
  await app.$client.end();
});

describe("loadRevisionResults", () => {
  it("reads each revision's stored result with rate access, newest first", async () => {
    const context = { organizationId, rateAccess: true };
    const results = await loadRevisionResults(app, context, scenarioId);

    expect(results.map(({ number }) => number)).toEqual([2, 1]);
    // The delivery plan's revision, in the same organization, is another scenario's.
    expect(results.map(({ id }) => id)).not.toContain(
      copyId(DEMO_IDS.deliveryRevision, organizationId),
    );
    for (const { id, result } of results) {
      const stored = await loadRevision(app, context, id);
      expect(result).toEqual(stored?.view.restricted?.result);
    }
    const [second, first] = results.map(({ result }) => result.netMarginCents);
    if (!isDetermined(first!) || !isDetermined(second!)) throw new Error("Undetermined margin");
    expect(second).toBeLessThan(first);
  });

  it("reads nothing without rate access", async () => {
    expect(
      await loadRevisionResults(app, { organizationId, rateAccess: false }, scenarioId),
    ).toEqual([]);
  });

  it("reads nothing of another organization's scenario", async () => {
    expect(
      await loadRevisionResults(app, { organizationId: other, rateAccess: true }, scenarioId),
    ).toEqual([]);
  });
});
