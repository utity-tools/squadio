import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";

import { user } from "@/db/auth-schema";
import { copyOrganization } from "@/db/copy-organization";
import { deleteOrganizationWithRows } from "@/db/delete-organization";
import { DEMO_IDS, DEMO_ORGANIZATION_ID, seedDemo } from "@/db/demo-seed";
import { loadProjectActivity } from "@/db/load-project-activity";
import { scenarioRevisions, scenarios } from "@/db/schema";
import { withOrganization } from "@/db/tenant";
import { copyId } from "@/lib/visitors/copy-id";

import { SOME_DAY, appPool, newOrganization } from "./support";

// docs/domain.md, "The project page": a project's activity in one transaction, from what is stored
// and open. Synthetic data only.

const app = drizzle(appPool(2));
const authorId = randomUUID();
const email = `activity-author-${authorId}@squadio.test`;
/** The demo's Mobile app: a chosen scenario and an alternative of its revision. */
const MOBILE = "6d656d6f-0000-4000-8000-000000000103";
let mine: string;
let other: string;

const ours = (id: string) => copyId(id, mine);
const day = new Date(`${SOME_DAY}T12:00:00Z`);

beforeAll(async () => {
  await seedDemo(app, SOME_DAY);
  mine = await newOrganization(app);
  other = await newOrganization(app);
  for (const id of [mine, other]) {
    await app.transaction((tx) => copyOrganization(tx, DEMO_ORGANIZATION_ID, id));
  }
  await app.insert(user).values({ id: authorId, name: "Ada Synthetic", email });
  await addRevisions(9);
});

afterAll(async () => {
  for (const id of [mine, other]) {
    await app.transaction((tx) => deleteOrganizationWithRows(tx, id));
  }
  await app.delete(user).where(eq(user.id, authorId));
  await app.$client.end();
});

const load = (organizationId: string, projectId: string, rateAccess = false) =>
  loadProjectActivity(app, { organizationId, rateAccess }, projectId);

/** `count` revisions of the plan after its first, one a minute, by Ada; their open part is its own. */
const addRevisions = (count: number) =>
  withOrganization(app, { organizationId: mine, rateAccess: true }, async (tx) => {
    const [first] = await tx
      .select()
      .from(scenarioRevisions)
      .where(eq(scenarioRevisions.id, ours(DEMO_IDS.deliveryRevision)));
    if (!first) throw new Error("expected the copy's revision");
    for (let n = 1; n <= count; n++) {
      await tx.insert(scenarioRevisions).values({
        organizationId: mine,
        scenarioId: first.scenarioId,
        number: first.number + n,
        madeAt: new Date(day.getTime() + n * 60_000),
        authorId,
        reason: "saved",
        openPart: first.openPart,
      });
    }
  });

describe("loadProjectActivity", () => {
  it("reads the demo's chosen revision and its alternative, the same with or without rate access", async () => {
    const expected = {
      running: { id: DEMO_IDS.deliveryRevision, number: 1, madeAt: day },
      origins: new Map([
        [
          DEMO_IDS.deliveryAlternative,
          {
            revision: {
              id: DEMO_IDS.deliveryRevision,
              number: 1,
              scenarioId: DEMO_IDS.deliveryScenario,
              scenarioName: "Delivery plan",
            },
            author: null,
            derivedAt: day,
          },
        ],
      ]),
      more: false,
    };
    for (const rateAccess of [true, false]) {
      const activity = await load(DEMO_ORGANIZATION_ID, MOBILE, rateAccess);

      expect(activity).toMatchObject(expected);
      expect(activity.events).toMatchObject([
        {
          kind: "origin",
          at: day,
          origin: { scenario: { name: "Delivery plan (alternative)" }, author: null },
        },
        {
          kind: "revision",
          at: day,
          revision: {
            id: DEMO_IDS.deliveryRevision,
            number: 1,
            reason: "chosen",
            author: null,
            chosen: true,
            scenario: { id: DEMO_IDS.deliveryScenario, name: "Delivery plan" },
          },
        },
      ]);
    }
  });

  it("is empty for a project nobody saved, and for another organization's", async () => {
    const empty = { running: null, origins: new Map(), events: [], more: false };
    expect(await load(DEMO_ORGANIZATION_ID, DEMO_IDS.project)).toEqual(empty);
    expect(await load(mine, copyId(MOBILE, other))).toEqual(empty);
  });

  it("refuses an id that is not a UUID", async () => {
    await expect(load(mine, "portal")).rejects.toThrow(ZodError);
  });

  it("keeps the newest eight, and the revision the project runs on when it is older", async () => {
    const activity = await load(mine, ours(MOBILE));

    expect(
      activity.events.map((event) => event.kind === "revision" && event.revision.number),
    ).toEqual([10, 9, 8, 7, 6, 5, 4, 3]);
    expect(activity.events[0]).toMatchObject({ revision: { author: "Ada Synthetic" } });
    expect(activity.more).toBe(true);
    expect(activity.running).toEqual({
      id: ours(DEMO_IDS.deliveryRevision),
      number: 1,
      madeAt: day,
    });
    // The alternative's row still says where it came from, past the eight.
    expect([...activity.origins.keys()]).toEqual([ours(DEMO_IDS.deliveryAlternative)]);
  });

  it("orders revisions of the same instant and number always the same way", async () => {
    const ids = await withOrganization(
      app,
      { organizationId: other, rateAccess: true },
      async (tx) => {
        const [first] = await tx
          .select()
          .from(scenarioRevisions)
          .where(eq(scenarioRevisions.id, copyId(DEMO_IDS.deliveryRevision, other)));
        if (!first) throw new Error("expected the copy's revision");
        const values = [first.scenarioId, copyId(DEMO_IDS.deliveryAlternative, other)].map(
          (scenarioId) => ({
            id: randomUUID(),
            organizationId: other,
            scenarioId,
            number: 2,
            madeAt: new Date(day.getTime() + 60_000),
            reason: "saved" as const,
            openPart: first.openPart,
          }),
        );
        await tx.insert(scenarioRevisions).values(values);
        return values.map(({ id }) => id);
      },
    );

    const { events } = await load(other, copyId(MOBILE, other));

    expect(
      events.slice(0, 2).map((event) => event.kind === "revision" && event.revision.id),
    ).toEqual(ids.sort().reverse());
  });

  it("names nobody once the author's account is gone", async () => {
    await app.delete(user).where(eq(user.id, authorId));

    const { events } = await load(mine, ours(MOBILE));

    expect(events[0]).toMatchObject({ revision: { number: 10, author: null } });
  });

  it("keeps an alternative whose revision is gone, without one", async () => {
    await withOrganization(app, { organizationId: mine, rateAccess: true }, (tx) =>
      tx
        .update(scenarios)
        .set({ derivedFromRevisionId: null })
        .where(eq(scenarios.id, ours(DEMO_IDS.deliveryAlternative))),
    );

    const { origins } = await load(mine, ours(MOBILE));

    expect(origins.get(ours(DEMO_IDS.deliveryAlternative))).toMatchObject({ revision: null });
  });
});
