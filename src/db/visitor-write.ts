import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { copyId } from "@/lib/visitors/copy-id";
import { type FirstWrite, SESSION_COOKIES } from "@/lib/visitors/first-write";
import { VISITOR_COOKIE, VISITOR_COOKIE_MAX_AGE, hashToken, newToken } from "@/lib/visitors/token";

import { DEMO_ORGANIZATION_ID, demoAccessContext, editContextFor } from "./access";
import { copyOrganization } from "./copy-organization";
import { VISITOR_COPY_NAME, insertOrganization } from "./organizations";
import { assignments, categories, people, projects, scenarioRevisions, scenarios } from "./schema";
import { type TenantTransaction, setAccessContext, withOrganization } from "./tenant";

// ADR 0011: what a visitor's write does around the write itself, a save, a choice or a revision.
// With a copy, the write goes into it and the claim is touched, so the clean-up keeps it; the
// cookie is left alone, since setting one in a Server Action re-renders the whole page. Without
// one, a single transaction claims a copy, copies the demo template and makes the write there, naming the
// copy's ids; a refused write or the daily limit leaves no copy and no cookie.

/**
 * What a write needs of its request: the cookie operations, Next's `cookies()`, and whether it may
 * make a copy (currentWriter in request-access.ts); a fake in tests.
 */
export type CookieJar = {
  firstWrite: FirstWrite;
  get(name: string): { value: string } | undefined;
  set(
    name: string,
    value: string,
    options: {
      httpOnly: boolean;
      secure: boolean;
      sameSite: "lax";
      path: string;
      maxAge: number;
    },
  ): void;
};

/** A write that worked: the scenario's new version, under the id it has in the copy. */
export type Written = { ok: true; version: number; scenarioId: string };

/** The copy a first write goes into: its organization and the template ids it was copied from. */
export type TemplateCopy = { organizationId: string; templateIds: ReadonlySet<string> };

export type VisitorWriteResult<Refused> =
  | (Written & {
      /**
       * After a first write only: the copy's id for each template id the page may hold
       * (assignments, people, categories, projects, scenarios), so it keeps its history.
       */
      renamed?: Record<string, string>;
    })
  | Refused
  /** The copy went away, or the cookie led to none: it was cleared. */
  | { ok: false; reason: "not-found" }
  /** The day's new copies ran out: nothing was written, and the page still reads the template. */
  | { ok: false; reason: "limit" }
  /** The session cookie leads to no session: it was cleared, and no copy was made. */
  | { ok: false; reason: "signed-out" }
  /** A signed-in account makes no copy of the demo. */
  | { ok: false; reason: "signed-in" };

/** What a write is about, under the id the page sent: what tells the demo's from anything else. */
export type WriteTarget = { scenarioId: string } | { revisionId: string };

/** Thrown inside a write's transaction to roll it back and return a result. */
class Rollback<Refused> extends Error {
  constructor(readonly result: Refused | { ok: false; reason: "not-found" | "limit" }) {
    super("rolled back");
  }
}

const COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;

function setCookie(jar: CookieJar, token: string) {
  jar.set(VISITOR_COOKIE, token, { ...COOKIE_OPTIONS, maxAge: VISITOR_COOKIE_MAX_AGE });
}

/** Expires a cookie: the same name and path, so the browser drops the one it holds. */
function clearCookie(jar: CookieJar, name: string) {
  jar.set(name, "", { ...COOKIE_OPTIONS, maxAge: 0 });
}

/** Whether the demo template holds what a write is about. */
async function inTemplate(db: NodePgDatabase, target: WriteTarget): Promise<boolean> {
  return withOrganization(db, { ...demoAccessContext, rateAccess: false }, async (tx) => {
    const rows =
      "scenarioId" in target
        ? await tx
            .select({ id: scenarios.id })
            .from(scenarios)
            .where(eq(scenarios.id, target.scenarioId))
        : await tx
            .select({ id: scenarioRevisions.id })
            .from(scenarioRevisions)
            .where(eq(scenarioRevisions.id, target.revisionId));
    return rows.length > 0;
  });
}

/**
 * Refuses a first write the firewall does not count (ADR 0011, "Abuse"), or returns null when it
 * may make a copy. A cookie that leads nowhere goes, and the next write, without it, meets the
 * limit. Without this, any made-up cookie, or an action sent as a form, would skip the limit.
 */
async function refuseUncounted(
  db: NodePgDatabase,
  jar: CookieJar,
  target: WriteTarget,
): Promise<{ ok: false; reason: "not-found" | "signed-out" | "signed-in" } | null> {
  const named = jar.get(VISITOR_COOKIE) !== undefined;
  if (named || jar.firstWrite === "stale-visitor") clearCookie(jar, VISITOR_COOKIE);
  switch (jar.firstWrite) {
    case "signed-in":
      // What is not the demo's is simply not there for this account.
      return { ok: false, reason: (await inTemplate(db, target)) ? "signed-in" : "not-found" };
    case "signed-out":
      for (const name of SESSION_COOKIES) clearCookie(jar, name);
      return { ok: false, reason: "signed-out" };
    case "stale-visitor":
    case "uncounted":
      return { ok: false, reason: "not-found" };
    case "counted":
      return named ? { ok: false, reason: "not-found" } : null;
  }
}

async function claim(tx: TenantTransaction, token: string, organizationId: string) {
  const { rows } = await tx.execute<{ outcome: string }>(
    sql`select app.claim_visitor_copy(${hashToken(token)}, ${organizationId}) as outcome`,
  );
  return rows[0]?.outcome;
}

/** The copy's ids of the rows a page shows: no ids of restricted rows go back to the client. */
async function openIds(tx: TenantTransaction): Promise<Set<string>> {
  const ids = new Set<string>();
  for (const table of [categories, people, projects, scenarios, assignments]) {
    for (const row of await tx.select({ id: table.id }).from(table)) ids.add(row.id);
  }
  return ids;
}

/**
 * Runs a visitor's write in their copy, making the copy on the first write. `write` runs inside
 * the transaction, with the copy's context and `rateAccess`; it gets the copy it is the first
 * write of, or null, and returns its result. A refused write keeps nothing, not even the claim's
 * touch.
 */
export async function writeForVisitor<Refused extends { ok: false }>(
  db: NodePgDatabase,
  jar: CookieJar,
  rateAccess: boolean,
  target: WriteTarget,
  write: (tx: TenantTransaction, copy: TemplateCopy | null) => Promise<Written | Refused>,
): Promise<VisitorWriteResult<Refused>> {
  const visitor = await editContextFor(db, jar.get(VISITOR_COOKIE)?.value);

  if (visitor) {
    const { token } = visitor;
    const context = { ...visitor.context, rateAccess };
    try {
      return await withOrganization(db, context, async (tx) => {
        // The touch comes first: it locks the claim before any tenant row, in the clean-up's order,
        // so the two never deadlock. A copy cleaned up since the lookup is gone, or claimed afresh
        // if the clean-up ended before the touch; either way nothing is kept.
        if ((await claim(tx, token, context.organizationId)) !== "touched") {
          throw new Rollback<Refused>({ ok: false, reason: "not-found" });
        }
        const written = await write(tx, null);
        // A refused write leaves the claim as it was.
        if (!written.ok) throw new Rollback(written);
        return written;
      });
    } catch (error) {
      if (error instanceof Rollback) return (error as Rollback<Refused>).result;
      throw error;
    }
  }

  const refused = await refuseUncounted(db, jar, target);
  if (refused) return refused;

  const fresh = newToken();
  const copy = randomUUID();
  try {
    const result = await db.transaction(async (tx) => {
      // The claim and the copy's rows reference the organization's row (ADR 0012), so it comes
      // first; a refused write or the limit rolls it back with everything else.
      await insertOrganization(tx, { id: copy, name: VISITOR_COPY_NAME });
      const claimed = await claim(tx, fresh, copy);
      if (claimed === "limit") throw new Rollback<Refused>({ ok: false, reason: "limit" });
      if (claimed !== "claimed") throw new Error(`A new visitor's claim was ${claimed}`);

      const templateIds = await copyOrganization(tx, DEMO_ORGANIZATION_ID, copy);
      // The copy ends without rate access; the write gets what the request has.
      if (rateAccess) await setAccessContext(tx, { organizationId: copy, rateAccess });
      // Read before the write: the page also holds ids of rows a save removes, which an undo
      // brings back under the copy's id.
      const open = await openIds(tx);
      const written = await write(tx, { organizationId: copy, templateIds });
      if (!written.ok) throw new Rollback(written);

      const renamed = Object.fromEntries(
        [...templateIds].flatMap((id) => {
          const copied = copyId(id, copy);
          return open.has(copied) ? [[id, copied]] : [];
        }),
      );
      return { ...written, renamed };
    });
    setCookie(jar, fresh);
    return result;
  } catch (error) {
    if (error instanceof Rollback) return (error as Rollback<Refused>).result;
    throw error;
  }
}
