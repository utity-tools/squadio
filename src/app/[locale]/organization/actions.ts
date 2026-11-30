"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";

import { currentSession } from "@/auth/session";
import { db } from "@/db/client";
import { deleteAccount, deleteMemberOrganization } from "@/db/delete-organization";
import { adoptVisitorCopy, createEmptyOrganization } from "@/db/start-organization";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { organizationNameSchema } from "@/lib/organizations/name";
import { VISITOR_COOKIE } from "@/lib/visitors/token";

// ADR 0012, "Starting an organization" and "Deleting": the Server Actions behind the organization
// page's forms. Who acts comes from the session, read on the server; the copy adopted, from the
// cookie's token. The start forms send a name and nothing else; the delete forms, nothing at all.

/** Why starting an organization did not happen; the form says so. */
export type StartError = "blank" | "too-long" | "no-copy" | "signed-out" | "failed";

export type StartState = { error: StartError | null };

/** What may be logged about an unexpected error: its kind and Postgres code, never its values. */
function describe(error: unknown): string {
  if (!(error instanceof Error)) return "unknown";
  const code = "code" in error && typeof error.code === "string" ? ` ${error.code}` : "";
  return `${error.name}${code}`;
}

/** The page's locale, sent by the form: `next/root-params` cannot be read inside an action. */
const localeSchema = z.enum(routing.locales).catch(routing.defaultLocale);

type Start = (
  starter: { userId: string; sessionId: string },
  name: string,
) => Promise<{ ok: true } | { ok: false; reason: "no-copy" }>;

async function start(
  form: FormData,
  run: Start,
  label: string,
  href: "/home" | "/import",
): Promise<StartState> {
  const name = organizationNameSchema.safeParse(form.get("name"));
  if (!name.success) {
    return { error: name.error.issues[0]?.message === "too-long" ? "too-long" : "blank" };
  }
  const session = await currentSession();
  if (!session) return { error: "signed-out" };
  try {
    const result = await run(session, name.data);
    if (!result.ok) return { error: result.reason };
  } catch (error) {
    console.error(`${label} failed: ${describe(error)}`);
    return { error: "failed" };
  }
  // Pages the browser already loaded or prefetched answered an account without an organization.
  refresh();
  // Outside the try: redirect throws to navigate.
  redirect({ href, locale: localeSchema.parse(form.get("locale")) });
  return { error: null };
}

/**
 * Creates an empty organization with the Consultancy template's settings, then leads to Inicio,
 * whose «Primeros pasos» says what comes next (ADR 0017).
 */
export async function startEmptyOrganization(
  _previous: StartState,
  form: FormData,
): Promise<StartState> {
  return start(
    form,
    (starter, name) => createEmptyOrganization(db, starter, name),
    "startEmpty",
    "/home",
  );
}

/**
 * Creates an empty organization, as `startEmptyOrganization` does, then leads to the import of
 * its categories (ADR 0016): the third way to start one.
 */
export async function startAndImport(_previous: StartState, form: FormData): Promise<StartState> {
  return start(
    form,
    (starter, name) => createEmptyOrganization(db, starter, name),
    "startAndImport",
    "/import",
  );
}

/** Adopts the visitor's copy the cookie leads to, clears the cookie and leads to Inicio. */
export async function adoptVisitorsCopy(
  _previous: StartState,
  form: FormData,
): Promise<StartState> {
  return start(
    form,
    async (starter, name) => {
      const jar = await cookies();
      const result = await adoptVisitorCopy(db, starter, jar.get(VISITOR_COOKIE)?.value, name);
      // The copy is the organization's now; the cookie would lead nowhere.
      if (result.ok) jar.delete(VISITOR_COOKIE);
      return result;
    },
    "adoptCopy",
    "/home",
  );
}

/** Why deleting did not happen; the dialog says so. */
export type DeleteError = "signed-out" | "no-organization" | "failed";

export type DeleteState = { error: DeleteError | null };

/** Deletes the organization the session's account owns, with all its data. */
export async function deleteOrganization(): Promise<DeleteState> {
  const session = await currentSession();
  if (!session) return { error: "signed-out" };
  try {
    const result = await deleteMemberOrganization(db, session);
    if (!result.ok) return { error: result.reason };
  } catch (error) {
    console.error(`deleteOrganization failed: ${describe(error)}`);
    return { error: "failed" };
  }
  // The page loads again, now with the ways to start an organization.
  refresh();
  return { error: null };
}

/**
 * Deletes the session's account and the organizations it was the only owner of, then leads to the
 * landing in the form's locale. Its sessions go with it, so the session cookie leads nowhere.
 */
export async function deleteOwnAccount(
  _previous: DeleteState,
  form: FormData,
): Promise<DeleteState> {
  const session = await currentSession();
  if (!session) return { error: "signed-out" };
  try {
    await deleteAccount(db, session.userId);
  } catch (error) {
    console.error(`deleteAccount failed: ${describe(error)}`);
    return { error: "failed" };
  }
  // Outside the try: redirect throws to navigate.
  redirect({ href: "/", locale: localeSchema.parse(form.get("locale")) });
  return { error: null };
}
