import { randomUUID } from "node:crypto";

import { drizzle } from "drizzle-orm/node-postgres";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { DEMO_IDS, seedDemo } from "@/db/demo-seed";
import {
  type Writer,
  chooseRevisionFor,
  deriveAlternativeFor,
  duplicateScenarioFor,
  saveRevisionFor,
  saveScenarioFor,
  setChoiceFor,
} from "@/db/scenario-writes";
import type { FirstWrite } from "@/lib/visitors/first-write";
import { SESSION_COOKIES } from "@/lib/visitors/first-write";
import { VISITOR_COOKIE } from "@/lib/visitors/token";

import { SOME_DAY, appPool, ownerPool } from "./support";

// ADR 0011, amended 2026-12-01: only a request the firewall counts makes a copy. Every write that
// can make one is tried with every kind of request that may not.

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

const maker = { commitSha: null, today: "2026-12-01" };
const suffix = () => " (copy)";
type Ids = { scenarioId: string; revisionId: string };
const DEMO: Ids = { scenarioId: DEMO_IDS.guideScenario, revisionId: DEMO_IDS.deliveryRevision };

const WRITES: Record<
  string,
  (writer: Writer, ids: Ids) => Promise<{ ok: boolean; reason?: string }>
> = {
  save: (writer, { scenarioId }) =>
    saveScenarioFor(app, writer, {
      scenarioId,
      baseVersion: 1,
      changes: [{ type: "edit", id: DEMO_IDS.guide.senior, set: { allocation: 50 } }],
    }),
  choose: (writer, { scenarioId }) =>
    setChoiceFor(
      app,
      writer,
      { scenarioId, baseVersion: 1 },
      { chosen: true, rateAccess: true, ...maker },
    ),
  unchoose: (writer, { scenarioId }) =>
    setChoiceFor(
      app,
      writer,
      { scenarioId, baseVersion: 1 },
      { chosen: false, rateAccess: true, ...maker },
    ),
  duplicate: (writer, { scenarioId }) =>
    duplicateScenarioFor(app, writer, { scenarioId }, { rateAccess: true, suffix }),
  "save a revision": (writer, { scenarioId }) =>
    saveRevisionFor(app, writer, { scenarioId, baseVersion: 1 }, { rateAccess: true, ...maker }),
  propose: (writer, { revisionId }) =>
    deriveAlternativeFor(app, writer, { revisionId }, { rateAccess: true, suffix }),
  "choose a revision": (writer, { revisionId }) =>
    chooseRevisionFor(app, writer, { revisionId, baseVersion: 1 }, { rateAccess: true }),
};

/** A request without a visitor's copy, and the cookies a write clears. */
function request(firstWrite: FirstWrite) {
  const cleared: string[] = [];
  const writer: Writer = {
    member: null,
    jar: {
      firstWrite,
      get: () => undefined,
      set: (name, value, { maxAge }) => {
        expect([value, maxAge]).toEqual(["", 0]);
        cleared.push(name);
      },
    },
  };
  return { writer, cleared };
}

const made = async () =>
  (
    await owner.query(
      `select (select count(*)::int from visitor_copies) as copies,
              (select count(*)::int from auth.organization) as organizations`,
    )
  ).rows[0];

const REFUSED: [FirstWrite, string, readonly string[]][] = [
  ["signed-in", "signed-in", []],
  ["signed-out", "signed-out", SESSION_COOKIES],
  ["stale-visitor", "not-found", [VISITOR_COOKIE]],
  ["uncounted", "not-found", []],
];

describe.each(Object.entries(WRITES))("a first write, to %s", (_name, write) => {
  it.each(REFUSED)("makes no copy when the request is %s", async (firstWrite, reason, cookies) => {
    const before = await made();
    const { writer, cleared } = request(firstWrite);

    expect(await write(writer, DEMO)).toEqual({ ok: false, reason });

    expect(await made()).toEqual(before);
    expect(cleared).toEqual(cookies);
  });

  it("tells a signed-in account «not found» for what is not the demo's", async () => {
    const before = await made();
    const { writer } = request("signed-in");
    const elsewhere = { scenarioId: randomUUID(), revisionId: randomUUID() };
    expect(await write(writer, elsewhere)).toEqual({ ok: false, reason: "not-found" });
    expect(await made()).toEqual(before);
  });
});
