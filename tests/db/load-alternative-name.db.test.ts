import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";

import { type Member, memberOf } from "@/db/access";
import { deleteOrganizationWithRows } from "@/db/delete-organization";
import { DEMO_IDS, seedDemo } from "@/db/demo-seed";
import { deriveAlternative } from "@/db/derive-alternative";
import { loadAlternativeName } from "@/db/load-alternative-name";
import { scenarios } from "@/db/schema";
import { type AccessContext, withOrganization } from "@/db/tenant";
import { copyId } from "@/lib/visitors/copy-id";

import { authAt } from "./auth";
import { type TestMember, ownerOfACopy, sessionOf } from "./members";
import { SOME_DAY, appPool } from "./support";

// docs/domain.md, "Derived alternative": the confirmation of «Proponer alternativa» names the
// draft it will make, read before anything is written, as the write names it. Synthetic data only.

const pool = appPool(2);
const app = drizzle(pool);
const auth = authAt(app, { at: "preview", signUp: true });
const suffix = (n: number) => (n === 1 ? " (alternativa)" : ` (alternativa ${n})`);

let ada: TestMember;
let bob: TestMember;
let adaMember: Member;

beforeAll(async () => {
  await seedDemo(app, SOME_DAY);
  ada = await ownerOfACopy(pool, app, auth, "ada-names");
  bob = await ownerOfACopy(pool, app, auth, "bob-names");
  const member = await memberOf(app, await sessionOf(auth, ada));
  if (!member) throw new Error("expected Ada's membership");
  adaMember = member;
});

afterAll(async () => {
  for (const id of [ada.organizationId, bob.organizationId]) {
    await app.transaction((tx) => deleteOrganizationWithRows(tx, id));
  }
  await pool.query(`delete from auth."user" where email = any($1)`, [[ada.email, bob.email]]);
  await pool.end();
});

const context = (organizationId: string, rateAccess = true): AccessContext => ({
  organizationId,
  rateAccess,
});
const adaRevision = () => copyId(DEMO_IDS.deliveryRevision, ada.organizationId);

const nameOf = (organizationId: string, scenarioId: string) =>
  withOrganization(app, context(organizationId), async (tx) => {
    const [row] = await tx
      .select({ name: scenarios.name })
      .from(scenarios)
      .where(eq(scenarios.id, scenarioId));
    return row?.name;
  });

const derive = async () => {
  const result = await deriveAlternative(
    app,
    context(ada.organizationId),
    { revisionId: adaRevision() },
    suffix,
    adaMember,
  );
  if (!result.ok) throw new Error(`expected an alternative, got ${result.reason}`);
  return result.scenarioId;
};

describe("loadAlternativeName", () => {
  it("names the draft as proposing it then does, and moves on once it exists", async () => {
    const first = await loadAlternativeName(
      app,
      context(ada.organizationId),
      adaRevision(),
      suffix,
    );
    expect(first).toMatch(/ \(alternativa( \d+)?\)$/);
    expect(await nameOf(ada.organizationId, await derive())).toBe(first);

    const second = await loadAlternativeName(
      app,
      context(ada.organizationId),
      adaRevision(),
      suffix,
    );
    expect(second).not.toBe(first);
    expect(await nameOf(ada.organizationId, await derive())).toBe(second);
  });

  it("reads open data only, the same without rate access", async () => {
    expect(
      await loadAlternativeName(app, context(ada.organizationId, false), adaRevision(), suffix),
    ).toBe(await loadAlternativeName(app, context(ada.organizationId), adaRevision(), suffix));
  });

  it("finds nothing for another organization's revision or one that does not exist", async () => {
    expect(
      await loadAlternativeName(app, context(bob.organizationId), adaRevision(), suffix),
    ).toBeNull();
    expect(
      await loadAlternativeName(app, context(ada.organizationId), randomUUID(), suffix),
    ).toBeNull();
  });

  it("throws a ZodError on an id that is not a UUID", async () => {
    await expect(
      loadAlternativeName(app, context(ada.organizationId), "not-a-uuid", suffix),
    ).rejects.toThrow(ZodError);
  });
});
