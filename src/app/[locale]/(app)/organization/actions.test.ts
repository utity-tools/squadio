// @vitest-environment node
// ADR 0012, "Starting an organization" and "Deleting": the organization page's Server Actions
// validate the name, act for the session the server reads, take the copy from the cookie and clear
// it once adopted, and delete only what the session's account owns.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  session: null as null | { userId: string; sessionId: string },
  cookies: { get: vi.fn(), delete: vi.fn() },
  createEmptyOrganization: vi.fn(),
  adoptVisitorCopy: vi.fn(),
  deleteMemberOrganization: vi.fn(),
  deleteAccount: vi.fn(),
  refresh: vi.fn(),
  redirect: vi.fn(),
}));
vi.mock("next/headers", () => ({ cookies: async () => mocks.cookies }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("@/db/client", () => ({ db: { client: "app" } }));
vi.mock("@/auth/session", () => ({ currentSession: async () => mocks.session }));
vi.mock("@/db/start-organization", () => ({
  createEmptyOrganization: mocks.createEmptyOrganization,
  adoptVisitorCopy: mocks.adoptVisitorCopy,
}));

vi.mock("@/db/delete-organization", () => ({
  deleteMemberOrganization: mocks.deleteMemberOrganization,
  deleteAccount: mocks.deleteAccount,
}));
vi.mock("@/i18n/navigation", () => ({ redirect: mocks.redirect }));

const { deleteOrganization, deleteOwnAccount, startOrganization } = await import("./actions");

const starter = { userId: "0b5e0c1e-0000-4000-8000-000000000001", sessionId: "s" };
const named = (name: unknown) => {
  const form = new FormData();
  if (typeof name === "string") form.set("name", name);
  return form;
};
const starting = (way: string, name: unknown, locale?: string) => {
  const form = named(name);
  form.set("way", way);
  if (locale) form.set("locale", locale);
  return form;
};
const initial = { error: null };

beforeEach(() => {
  mocks.session = starter;
  for (const mock of [
    mocks.createEmptyOrganization,
    mocks.adoptVisitorCopy,
    mocks.deleteMemberOrganization,
    mocks.deleteAccount,
    mocks.refresh,
    mocks.redirect,
    mocks.cookies.get,
    mocks.cookies.delete,
  ]) {
    mock.mockReset();
  }
});

describe("startOrganization, empty", () => {
  it("creates it for the session's account with the trimmed name, and leads to Inicio", async () => {
    mocks.createEmptyOrganization.mockResolvedValue({ ok: true, organizationId: "o" });
    expect(await startOrganization(initial, starting("empty", "  Synthetic Consulting "))).toEqual({
      error: null,
    });
    expect(mocks.createEmptyOrganization).toHaveBeenCalledWith(
      { client: "app" },
      expect.objectContaining(starter),
      "Synthetic Consulting",
    );
    // Pages already loaded said there was no organization: they are dropped before leaving.
    expect(mocks.refresh).toHaveBeenCalledBefore(mocks.redirect);
    expect(mocks.redirect).toHaveBeenCalledWith({ href: "/home", locale: "es" });
  });

  it("leads to Inicio in the form's locale", async () => {
    mocks.createEmptyOrganization.mockResolvedValue({ ok: true, organizationId: "o" });
    await startOrganization(initial, starting("empty", "Synthetic Consulting", "en"));
    expect(mocks.redirect).toHaveBeenCalledWith({ href: "/home", locale: "en" });
  });

  it("refuses a blank, missing or too long name without touching the database", async () => {
    expect(await startOrganization(initial, starting("empty", "   "))).toEqual({ error: "blank" });
    expect(await startOrganization(initial, starting("empty", undefined))).toEqual({
      error: "blank",
    });
    expect(await startOrganization(initial, starting("empty", "a".repeat(101)))).toEqual({
      error: "too-long",
    });
    expect(mocks.createEmptyOrganization).not.toHaveBeenCalled();
  });

  it("refuses without a session", async () => {
    mocks.session = null;
    expect(await startOrganization(initial, starting("empty", "Synthetic"))).toEqual({
      error: "signed-out",
    });
    expect(mocks.createEmptyOrganization).not.toHaveBeenCalled();
  });

  it("answers failed for an unexpected error, logging no values", async () => {
    mocks.createEmptyOrganization.mockRejectedValue(
      Object.assign(new Error("secret"), { code: "23505" }),
    );
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await startOrganization(initial, starting("empty", "Synthetic"))).toEqual({
      error: "failed",
    });
    expect(log).toHaveBeenCalledWith("startOrganization (empty) failed: Error 23505");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe("startOrganization, import", () => {
  // ADR 0016: the third way to start an organization creates an empty one, then leads to the import.
  it("creates an empty organization, then leads to the import in the form's locale", async () => {
    mocks.createEmptyOrganization.mockResolvedValue({ ok: true, organizationId: "o" });
    await startOrganization(initial, starting("import", "Synthetic Consulting", "en"));
    expect(mocks.createEmptyOrganization).toHaveBeenCalledWith(
      { client: "app" },
      expect.objectContaining(starter),
      "Synthetic Consulting",
    );
    expect(mocks.refresh).toHaveBeenCalledBefore(mocks.redirect);
    expect(mocks.redirect).toHaveBeenCalledWith({ href: "/import", locale: "en" });
  });

  it("stays on the page and says why when it cannot start one", async () => {
    expect(await startOrganization(initial, starting("import", " "))).toEqual({ error: "blank" });
    mocks.session = null;
    expect(await startOrganization(initial, starting("import", "Synthetic Consulting"))).toEqual({
      error: "signed-out",
    });
    expect(mocks.createEmptyOrganization).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});

describe("startOrganization, adopt", () => {
  it("adopts the cookie's copy, then clears the cookie and leads to Inicio", async () => {
    mocks.cookies.get.mockReturnValue({ value: "token" });
    mocks.adoptVisitorCopy.mockResolvedValue({ ok: true, organizationId: "o" });
    expect(await startOrganization(initial, starting("adopt", "Squadio example"))).toEqual({
      error: null,
    });
    expect(mocks.adoptVisitorCopy).toHaveBeenCalledWith(
      { client: "app" },
      expect.objectContaining(starter),
      "token",
      "Squadio example",
    );
    expect(mocks.cookies.delete).toHaveBeenCalledWith("squadio_visitor");
    expect(mocks.refresh).toHaveBeenCalledBefore(mocks.redirect);
    expect(mocks.redirect).toHaveBeenCalledWith({ href: "/home", locale: "es" });
  });

  it("keeps the cookie and says so when there is no copy to adopt", async () => {
    mocks.adoptVisitorCopy.mockResolvedValue({ ok: false, reason: "no-copy" });
    expect(await startOrganization(initial, starting("adopt", "Squadio example"))).toEqual({
      error: "no-copy",
    });
    expect(mocks.cookies.delete).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe("startOrganization, adopt, without a name", () => {
  it("takes the example's name the form sends", async () => {
    mocks.adoptVisitorCopy.mockResolvedValue({ ok: true, organizationId: "o" });
    const form = starting("adopt", "  ", "en");
    form.set("exampleName", "Squadio example");
    await startOrganization(initial, form);
    expect(mocks.adoptVisitorCopy.mock.calls[0]?.[3]).toBe("Squadio example");
  });

  it("still refuses a missing or too long one", async () => {
    expect(await startOrganization(initial, starting("adopt", " "))).toEqual({ error: "blank" });
    expect(await startOrganization(initial, starting("adopt", undefined))).toEqual({
      error: "blank",
    });
    expect(await startOrganization(initial, starting("adopt", "a".repeat(101)))).toEqual({
      error: "too-long",
    });
    expect(mocks.adoptVisitorCopy).not.toHaveBeenCalled();
  });
});

describe("startOrganization, any other way", () => {
  it("refuses a missing or unknown way without touching the database", async () => {
    expect(await startOrganization(initial, named("Synthetic"))).toEqual({ error: "failed" });
    expect(await startOrganization(initial, starting("merge", "Synthetic"))).toEqual({
      error: "failed",
    });
    expect(mocks.createEmptyOrganization).not.toHaveBeenCalled();
    expect(mocks.adoptVisitorCopy).not.toHaveBeenCalled();
  });
});

describe("deleteOrganization", () => {
  it("deletes the session's organization and reloads the page", async () => {
    mocks.deleteMemberOrganization.mockResolvedValue({ ok: true, organizationId: "o" });
    expect(await deleteOrganization()).toEqual({ error: null });
    expect(mocks.deleteMemberOrganization).toHaveBeenCalledWith({ client: "app" }, starter);
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("says so when the account owns no organization", async () => {
    mocks.deleteMemberOrganization.mockResolvedValue({ ok: false, reason: "no-organization" });
    expect(await deleteOrganization()).toEqual({ error: "no-organization" });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("refuses without a session", async () => {
    mocks.session = null;
    expect(await deleteOrganization()).toEqual({ error: "signed-out" });
    expect(mocks.deleteMemberOrganization).not.toHaveBeenCalled();
  });

  it("answers failed for an unexpected error, logging no values", async () => {
    mocks.deleteMemberOrganization.mockRejectedValue(
      Object.assign(new Error("secret"), { code: "23503" }),
    );
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await deleteOrganization()).toEqual({ error: "failed" });
    expect(log).toHaveBeenCalledWith("deleteOrganization failed: Error 23503");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe("deleteOwnAccount", () => {
  const inLocale = (locale: unknown) => {
    const form = new FormData();
    if (typeof locale === "string") form.set("locale", locale);
    return form;
  };

  it("deletes the session's account and leads to the landing in the form's locale", async () => {
    mocks.deleteAccount.mockResolvedValue({ deletedOrganizations: ["o"] });
    await deleteOwnAccount(initial, inLocale("en"));
    expect(mocks.deleteAccount).toHaveBeenCalledWith({ client: "app" }, starter.userId);
    expect(mocks.redirect).toHaveBeenCalledWith({ href: "/", locale: "en" });
  });

  it("leads to the default locale's landing when the form's is missing or unknown", async () => {
    mocks.deleteAccount.mockResolvedValue({ deletedOrganizations: [] });
    await deleteOwnAccount(initial, inLocale("xx"));
    await deleteOwnAccount(initial, inLocale(undefined));
    expect(mocks.redirect).toHaveBeenNthCalledWith(1, { href: "/", locale: "es" });
    expect(mocks.redirect).toHaveBeenNthCalledWith(2, { href: "/", locale: "es" });
  });

  it("refuses without a session", async () => {
    mocks.session = null;
    expect(await deleteOwnAccount(initial, inLocale("es"))).toEqual({ error: "signed-out" });
    expect(mocks.deleteAccount).not.toHaveBeenCalled();
  });

  it("answers failed for an unexpected error and stays on the page", async () => {
    mocks.deleteAccount.mockRejectedValue(new Error("secret"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await deleteOwnAccount(initial, inLocale("es"))).toEqual({ error: "failed" });
    expect(log).toHaveBeenCalledWith("deleteAccount failed: Error");
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
