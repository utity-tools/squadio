import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";

import { DEMO_IDS, DEMO_ORGANIZATION_ID, seedDemo } from "@/db/demo-seed";
import { scenarios } from "@/db/schema";
import { withOrganization } from "@/db/tenant";
import {
  chooseForVisitor,
  chooseRevisionForVisitor,
  unchooseForVisitor,
} from "@/db/visitor-choose";
import type { CookieJar } from "@/db/visitor-write";
import { copyId } from "@/lib/visitors/copy-id";
import { VISITOR_COOKIE } from "@/lib/visitors/token";

import { SOME_DAY, appPool, claimCopies, ownerPool } from "./support";

// docs/domain.md, "Choosing a scenario", and ADR 0011: a visitor chooses or unchooses a scenario
// of their copy. Without one, the first choice makes it, like a first save. Synthetic data only.

const app = drizzle(appPool(1));
const owner = ownerPool();

afterAll(async () => {
  await app.$client.end();
  await owner.end();
});

beforeEach(async () => {
  await seedDemo(app, SOME_DAY);
  await owner.query("delete from visitor_copies");
});

type Set = { name: string; value: string };

/** A cookie jar that starts with `cookie` and records what a choice sets. */
function jar(cookie?: string) {
  const sets: Set[] = [];
  const cookies: CookieJar = {
    firstWrite: "counted",
    get: (name) => (name === VISITOR_COOKIE && cookie ? { value: cookie } : undefined),
    set: (name, value) => sets.push({ name, value }),
  };
  return { cookies, sets };
}

const copies = async () =>
  (
    await owner.query<{ organization_id: string; last_saved_at: Date }>(
      "select organization_id, last_saved_at from visitor_copies",
    )
  ).rows;

/** A scenario's chosen flag and version, and whether it points at a revision. */
const stateOf = (organizationId: string, scenarioId: string) =>
  withOrganization(app, { organizationId, rateAccess: true }, async (tx) => {
    const [scenario] = await tx
      .select({
        chosen: scenarios.chosen,
        version: scenarios.version,
        chosenRevisionId: scenarios.chosenRevisionId,
      })
      .from(scenarios)
      .where(eq(scenarios.id, scenarioId));
    const { chosenRevisionId, ...rest } = scenario ?? { chosenRevisionId: null };
    return { ...rest, pointsAtRevision: chosenRevisionId !== null };
  });

const guide = { scenarioId: DEMO_IDS.guideScenario, baseVersion: 1 };
/** When the visitor chooses, as the page's action sets it. */
const MAKER = { commitSha: null, today: SOME_DAY };

describe("chooseForVisitor: the first choice", () => {
  it("copies the demo, chooses the copy's scenario and sets the cookie", async () => {
    const { cookies, sets } = jar();
    const result = await chooseForVisitor(app, cookies, guide, true, MAKER);

    const [copy] = await copies();
    if (!copy || !result.ok) throw new Error("expected a copy and a chosen result");
    const org = copy.organization_id;
    const scenarioId = copyId(DEMO_IDS.guideScenario, org);
    expect(result).toMatchObject({ ok: true, version: 2, scenarioId });
    expect(await stateOf(org, scenarioId)).toEqual({
      chosen: true,
      version: 2,
      pointsAtRevision: true,
    });
    // The template is never chosen.
    expect(await stateOf(DEMO_ORGANIZATION_ID, DEMO_IDS.guideScenario)).toEqual({
      chosen: false,
      version: 1,
      pointsAtRevision: false,
    });
    expect(sets.map(({ name }) => name)).toEqual([VISITOR_COOKIE]);
  });

  it("tells the page the copy's ids for what it shows", async () => {
    const { cookies } = jar();
    const result = await chooseForVisitor(app, cookies, guide, true, MAKER);
    if (!result.ok) throw new Error("expected a chosen result");
    const org = (await copies())[0]?.organization_id ?? "";
    expect(result.renamed?.[DEMO_IDS.guide.senior]).toBe(copyId(DEMO_IDS.guide.senior, org));
    expect(result.renamed?.[DEMO_IDS.guideScenario]).toBe(result.scenarioId);
  });

  it("leaves no copy and no cookie when the choice is refused", async () => {
    const { cookies, sets } = jar();
    const scenarioId = DEMO_IDS.missingRateScenario;
    expect(
      await chooseForVisitor(app, cookies, { scenarioId, baseVersion: 1 }, true, MAKER),
    ).toEqual({
      ok: false,
      reason: "missing-rate",
    });
    expect(await chooseForVisitor(app, cookies, { ...guide, baseVersion: 7 }, true, MAKER)).toEqual(
      {
        ok: false,
        reason: "conflict",
        version: 1,
      },
    );
    expect(await copies()).toEqual([]);
    expect(sets).toEqual([]);
  });

  it("refuses without rate access, making no copy", async () => {
    const { cookies, sets } = jar();
    expect(await chooseForVisitor(app, cookies, guide, false, MAKER)).toEqual({
      ok: false,
      reason: "no-rate-access",
    });
    expect(await copies()).toEqual([]);
    expect(sets).toEqual([]);
  });

  it("stops at the day's limit, choosing nothing", async () => {
    await owner.query(claimCopies(200));
    const { cookies, sets } = jar();
    expect(await chooseForVisitor(app, cookies, guide, true, MAKER)).toEqual({
      ok: false,
      reason: "limit",
    });
    expect(await copies()).toHaveLength(200);
    expect(sets).toEqual([]);
  });

  it("unchooses a scenario the template has chosen, in a new copy", async () => {
    const { cookies, sets } = jar();
    // The seed chose it as choosing does, which moved its version on.
    const delivery = { scenarioId: DEMO_IDS.deliveryScenario, baseVersion: 2 };
    const result = await unchooseForVisitor(app, cookies, delivery, true);
    if (!result.ok) throw new Error("expected an unchosen result");
    const org = (await copies())[0]?.organization_id ?? "";
    expect(await stateOf(org, result.scenarioId)).toEqual({
      chosen: false,
      version: 3,
      pointsAtRevision: false,
    });
    expect(await stateOf(DEMO_ORGANIZATION_ID, DEMO_IDS.deliveryScenario)).toMatchObject({
      chosen: true,
      pointsAtRevision: true,
    });
    expect(sets).toHaveLength(1);
  });

  it("refuses input that is not a valid choice", async () => {
    const { cookies } = jar();
    await expect(
      chooseForVisitor(app, cookies, { scenarioId: "nope", baseVersion: 1 }, true, MAKER),
    ).rejects.toBeInstanceOf(ZodError);
  });
});

describe("chooseForVisitor: with a copy", () => {
  const firstChoice = async () => {
    const { cookies, sets } = jar();
    const result = await chooseForVisitor(app, cookies, guide, true, MAKER);
    if (!result.ok) throw new Error("expected the first choice to work");
    // With two visitors, their copy is the one the scenario's id was derived for.
    const org =
      (await copies()).find(
        ({ organization_id }) =>
          copyId(DEMO_IDS.guideScenario, organization_id) === result.scenarioId,
      )?.organization_id ?? "";
    return { token: sets[0]?.value ?? "", org, scenarioId: result.scenarioId };
  };

  it("unchooses and chooses again in the same copy, touching its claim only", async () => {
    const { token, org, scenarioId } = await firstChoice();
    await owner.query("update visitor_copies set last_saved_at = now() - interval '3 days'");

    const { cookies, sets } = jar(token);
    expect(await unchooseForVisitor(app, cookies, { scenarioId, baseVersion: 2 }, true)).toEqual({
      ok: true,
      version: 3,
      scenarioId,
    });
    expect(await stateOf(org, scenarioId)).toEqual({
      chosen: false,
      version: 3,
      pointsAtRevision: false,
    });
    expect(
      await chooseForVisitor(app, cookies, { scenarioId, baseVersion: 3 }, true, MAKER),
    ).toEqual({
      ok: true,
      version: 4,
      scenarioId,
    });

    const rows = await copies();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.last_saved_at.getTime()).toBeGreaterThan(Date.now() - 60_000);
    expect(sets).toEqual([]);
  });

  it("returns a conflict for a stale version, changing nothing", async () => {
    const { token, org, scenarioId } = await firstChoice();
    const { cookies } = jar(token);
    expect(await unchooseForVisitor(app, cookies, { scenarioId, baseVersion: 1 }, true)).toEqual({
      ok: false,
      reason: "conflict",
      version: 2,
    });
    expect(await stateOf(org, scenarioId)).toEqual({
      chosen: true,
      version: 2,
      pointsAtRevision: true,
    });
  });

  it("refuses without rate access, whatever the copy", async () => {
    const { token, org, scenarioId } = await firstChoice();
    const { cookies } = jar(token);
    expect(await unchooseForVisitor(app, cookies, { scenarioId, baseVersion: 2 }, false)).toEqual({
      ok: false,
      reason: "no-rate-access",
    });
    expect(await stateOf(org, scenarioId)).toMatchObject({ chosen: true });
  });

  it("never reaches another visitor's copy, whatever scenario it names", async () => {
    const a = await firstChoice();
    const b = await firstChoice();
    const { cookies } = jar(a.token);
    expect(
      await unchooseForVisitor(app, cookies, { scenarioId: b.scenarioId, baseVersion: 2 }, true),
    ).toEqual({ ok: false, reason: "not-found" });
    expect(await stateOf(b.org, b.scenarioId)).toMatchObject({ chosen: true });
  });
});

describe("chooseRevisionForVisitor", () => {
  const delivery = DEMO_IDS.deliveryScenario;
  /** The template's delivery plan was chosen by the seed, which moved its version on. */
  const deliveryVersion = async () => (await stateOf(DEMO_ORGANIZATION_ID, delivery)).version ?? 0;

  it("refuses the template's chosen revision as changing nothing, leaving no copy", async () => {
    const { cookies, sets } = jar();
    const request = { revisionId: DEMO_IDS.deliveryRevision, baseVersion: await deliveryVersion() };

    expect(await chooseRevisionForVisitor(app, cookies, request, true)).toEqual({
      ok: false,
      reason: "no-change",
    });
    expect(await copies()).toEqual([]);
    expect(sets).toEqual([]);
  });

  it("chooses a revision of their copy, whose page names the copy's id", async () => {
    const first = jar();
    const unchosen = await unchooseForVisitor(
      app,
      first.cookies,
      { scenarioId: delivery, baseVersion: await deliveryVersion() },
      true,
    );
    if (!unchosen.ok) throw new Error("expected the first unchoice to work");
    const org =
      (await copies()).find(
        ({ organization_id }) => copyId(delivery, organization_id) === unchosen.scenarioId,
      )?.organization_id ?? "";
    const { cookies } = jar(first.sets[0]?.value);

    const revisionId = copyId(DEMO_IDS.deliveryRevision, org);
    const request = { revisionId, baseVersion: unchosen.version };
    expect(await chooseRevisionForVisitor(app, cookies, request, true)).toEqual({
      ok: true,
      version: unchosen.version + 1,
      scenarioId: unchosen.scenarioId,
    });
    expect(await stateOf(org, unchosen.scenarioId)).toEqual({
      chosen: true,
      version: unchosen.version + 1,
      pointsAtRevision: true,
    });
  });

  it("refuses without rate access, making no copy", async () => {
    const { cookies } = jar();
    const request = { revisionId: DEMO_IDS.deliveryRevision, baseVersion: 1 };

    expect(await chooseRevisionForVisitor(app, cookies, request, false)).toEqual({
      ok: false,
      reason: "no-rate-access",
    });
    expect(await copies()).toEqual([]);
  });
});
