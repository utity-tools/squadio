import { drizzle } from "drizzle-orm/node-postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type Member, memberOf } from "@/db/access";
import { seedDemo } from "@/db/demo-seed";
import { loadOrganizationOverview } from "@/db/organization-overview";
import { countOrganization } from "@/db/organization-counts";
import { createEmptyOrganization } from "@/db/start-organization";

import { authAt, emailFor, signInOnPreview } from "./auth";
import { type TestMember, ownerOfACopy, sessionOf, userIdOf } from "./members";
import { SOME_DAY, appPool } from "./support";

// The design system's D-11: deleting the organization says how much it takes. The counts are the
// member's own organization's, read inside its context, and hold no money (ADR 0005).

const pool = appPool(2);
const app = drizzle(pool);
const auth = authAt(app, { at: "preview", signUp: true });

let ada: TestMember;
let bob: TestMember;
const viewerEmail = emailFor("viewer");
const emptyEmail = emailFor("empty");

async function membershipOf(member: TestMember): Promise<Member> {
  const found = await memberOf(app, await sessionOf(auth, member));
  if (!found) throw new Error(`expected ${member.email}'s membership`);
  return found;
}

beforeAll(async () => {
  await seedDemo(app, SOME_DAY);
  ada = await ownerOfACopy(pool, app, auth, "ada");
  bob = await ownerOfACopy(pool, app, auth, "bob");
});

afterAll(async () => {
  await pool.query(`delete from auth."user" where email = any($1)`, [
    [ada.email, bob.email, viewerEmail, emptyEmail],
  ]);
  await pool.end();
});

describe("countOrganization", () => {
  it("counts the organization's own projects, scenarios, people and categories", async () => {
    const member = await membershipOf(ada);
    const counts = await countOrganization(app, member);
    const overview = await loadOrganizationOverview(app, member);

    expect(counts.projects).toBe(overview?.projects.length);
    expect(counts.scenarios).toBe(
      overview?.projects.reduce((sum, project) => sum + project.scenarios.length, 0),
    );
    expect(counts.people).toBeGreaterThan(0);
    expect(counts.categories).toBeGreaterThan(0);
    // Bob's copy holds the same rows, and none of them is counted twice.
    expect(await countOrganization(app, await membershipOf(bob))).toEqual(counts);
  });

  it("counts the other members, never the account that asks", async () => {
    const member = await membershipOf(ada);
    expect((await countOrganization(app, member)).otherMembers).toBe(0);

    await signInOnPreview(auth, viewerEmail);
    await pool.query(
      `insert into auth.member (organization_id, user_id, role) values ($1, $2, 'viewer')`,
      [ada.organizationId, await userIdOf(pool, viewerEmail)],
    );

    expect((await countOrganization(app, member)).otherMembers).toBe(1);
    expect((await countOrganization(app, await membershipOf(bob))).otherMembers).toBe(0);
  });

  it("counts nothing in an empty organization, while others hold rows", async () => {
    const cookie = await signInOnPreview(auth, emptyEmail);
    const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
    if (!session) throw new Error("expected a session");
    const created = await createEmptyOrganization(
      app,
      { userId: session.user.id, sessionId: session.session.id },
      "Synthetic Consulting",
    );
    if (!created.ok) throw new Error("expected an organization");
    const member = await memberOf(app, { userId: session.user.id });
    if (!member) throw new Error("expected the membership");

    expect(await countOrganization(app, member)).toEqual({
      projects: 0,
      scenarios: 0,
      people: 0,
      categories: 0,
      otherMembers: 0,
    });
  });
});
