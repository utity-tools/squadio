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
import { START_WAYS, type StartWay } from "@/lib/organizations/start";
import { VISITOR_COOKIE } from "@/lib/visitors/token";

// ADR 0012, "Starting an organization" and "Deleting": the Server Actions behind the organization
// page's forms. Who acts comes from the session, read on the server; the copy adopted, from the
// cookie's token. The start form sends a name, a way
// and the locale; the delete forms, nothing at all.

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
const localeOf = (form: FormData) => localeSchema.parse(form.get("locale"));

type Start = (
  starter: { userId: string; sessionId: string },
  name: string,
) => Promise<{ ok: true } | { ok: false; reason: "no-copy" }>;

async function start(
  typedName: unknown,
  form: FormData,
  run: Start,
  way: StartWay,
  href: "/home" | "/import",
): Promise<StartState> {
  const name = organizationNameSchema.safeParse(typedName);
  if (!name.success) {
    return { error: name.error.issues[0]?.message === "too-long" ? "too-long" : "blank" };
  }
  const session = await currentSession();
  if (!session) return { error: "signed-out" };
  try {
    const result = await run(session, name.data);
    if (!result.ok) return { error: result.reason };
  } catch (error) {
    console.error(`startOrganization (${way}) failed: ${describe(error)}`);
    return { error: "failed" };
  }
  // Pages the browser already loaded or prefetched answered an account without an organization.
  refresh();
  // Outside the try: redirect throws to navigate.
  redirect({ href, locale: localeOf(form) });
  return { error: null };
}

/** The ways to start one; any other is refused. */
const waySchema = z.enum(START_WAYS);

/**
 * Starts the organization the form asks for (ADR 0012): empty, with the Consultancy template's
 * settings; the same, but leading to the import of its categories (ADR 0016); or by adopting the
 * visitor's copy the cookie leads to, named the example when the name is left blank.
 */
export async function startOrganization(
  _previous: StartState,
  form: FormData,
): Promise<StartState> {
  const way = waySchema.safeParse(form.get("way"));
  if (!way.success) return { error: "failed" };
  switch (way.data) {
    case "import":
    case "empty":
      return start(
        form.get("name"),
        form,
        (starter, name) => createEmptyOrganization(db, starter, name),
        way.data,
        way.data === "import" ? "/import" : "/home",
      );
    case "adopt":
      return start(adoptedName(form), form, adoptCopy, way.data, "/home");
  }
}

/**
 * The name sent for an adopted copy, or, if it was left blank, the example's, which the form sends
 * in the page's language: an action cannot read messages (src/i18n/server-actions.test.ts).
 */
function adoptedName(form: FormData) {
  const name = form.get("name");
  return typeof name === "string" && name.trim() === "" ? form.get("exampleName") : name;
}

/** Adopts the visitor's copy the cookie leads to, then clears the cookie. */
const adoptCopy: Start = async (starter, name) => {
  const jar = await cookies();
  const result = await adoptVisitorCopy(db, starter, jar.get(VISITOR_COOKIE)?.value, name);
  // The copy is the organization's now; the cookie would lead nowhere.
  if (result.ok) jar.delete(VISITOR_COOKIE);
  return result;
};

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
  redirect({ href: "/", locale: localeOf(form) });
  return { error: null };
}
