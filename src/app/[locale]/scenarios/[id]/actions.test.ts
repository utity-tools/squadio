// @vitest-environment node
// ADR 0011, "Saving", and docs/domain.md, "Choosing a scenario": the Server Actions validate their
// input and hand on who the request is: the session's member, resolved on the server (ADR 0012),
// and the request's cookies.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  cookies: { get: vi.fn(), set: vi.fn() } as Record<string, unknown>,
  member: { organizationId: "0b5e0c1e-0000-4000-8000-000000000001" } as unknown,
  saveScenarioFor: vi.fn(),
  setChoiceFor: vi.fn(),
  duplicateScenarioFor: vi.fn(),
  saveRevisionFor: vi.fn(),
  previewScenarioChoiceFor: vi.fn(),
  previewRevisionFor: vi.fn(),
  visitor: { organizationId: "0b5e0c1e-0000-4000-8000-000000000002", rateAccess: true },
  env: { VERCEL_GIT_COMMIT_SHA: "0123456789abcdef0123456789abcdef01234567" as string | undefined },
  refresh: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/db/client", () => ({ db: { client: "app" } }));
vi.mock("@/env", () => ({ env: mocks.env }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh, revalidatePath: mocks.revalidatePath }));
vi.mock("@/db/request-access", () => ({
  currentWriter: async () => ({ member: mocks.member, jar: mocks.cookies }),
  currentMember: async () => mocks.member,
  currentAccessContext: async () => mocks.visitor,
}));
vi.mock("@/db/scenario-writes", () => ({
  saveScenarioFor: mocks.saveScenarioFor,
  setChoiceFor: mocks.setChoiceFor,
  duplicateScenarioFor: mocks.duplicateScenarioFor,
  saveRevisionFor: mocks.saveRevisionFor,
  previewScenarioChoiceFor: mocks.previewScenarioChoiceFor,
  previewRevisionFor: mocks.previewRevisionFor,
}));

const writer = { member: mocks.member, jar: mocks.cookies };

const {
  duplicateScenario,
  previewRevision,
  previewScenarioChoice,
  saveRevision,
  saveScenario,
  setScenarioChoice,
} = await import("./actions");

const valid = {
  scenarioId: "6d656d6f-0000-4000-8000-000000000200",
  baseVersion: 1,
  changes: [{ type: "remove", id: "6d656d6f-0000-4000-8000-000000000303" }],
};

beforeEach(() => {
  for (const mock of [
    mocks.saveScenarioFor,
    mocks.setChoiceFor,
    mocks.duplicateScenarioFor,
    mocks.saveRevisionFor,
    mocks.previewScenarioChoiceFor,
    mocks.previewRevisionFor,
    mocks.refresh,
    mocks.revalidatePath,
  ]) {
    mock.mockReset();
  }
});

describe("saveScenario", () => {
  it("saves for the request's member and cookies", async () => {
    mocks.saveScenarioFor.mockResolvedValue({ ok: true, version: 2, scenarioId: valid.scenarioId });
    expect(await saveScenario(valid)).toEqual({
      ok: true,
      version: 2,
      scenarioId: valid.scenarioId,
    });
    expect(mocks.saveScenarioFor).toHaveBeenCalledWith({ client: "app" }, writer, valid);
  });

  it("refuses input that is not a valid save, without touching the database", async () => {
    for (const input of [undefined, "save", { ...valid, changes: [] }, { ...valid, extra: true }]) {
      expect(await saveScenario(input)).toEqual({ ok: false, reason: "invalid" });
    }
    expect(mocks.saveScenarioFor).not.toHaveBeenCalled();
  });

  it("answers failed for an unexpected error, logging no values", async () => {
    const error = Object.assign(new Error("duplicate key value (id)=(secret)"), { code: "23505" });
    mocks.saveScenarioFor.mockRejectedValue(error);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await saveScenario(valid)).toEqual({ ok: false, reason: "failed" });
    expect(log).toHaveBeenCalledWith("saveScenario failed: Error 23505");
  });
});

describe("setScenarioChoice", () => {
  const choice = { scenarioId: valid.scenarioId, baseVersion: 1 };

  // The action stamps Madrid's day: pin the clock so the expected day never depends on the run's.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-23T23:30:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("chooses or unchooses for the request, with rate access, and refreshes the page", async () => {
    mocks.setChoiceFor
      .mockResolvedValueOnce({ ok: true, version: 2, scenarioId: valid.scenarioId })
      .mockResolvedValueOnce({ ok: true, version: 3, scenarioId: valid.scenarioId });
    expect(await setScenarioChoice({ ...choice, chosen: true })).toEqual({
      ok: true,
      version: 2,
      scenarioId: valid.scenarioId,
    });
    expect(mocks.setChoiceFor).toHaveBeenCalledWith({ client: "app" }, writer, choice, {
      chosen: true,
      rateAccess: true,
      commitSha: "0123456789abcdef0123456789abcdef01234567",
      today: "2026-11-24",
    });
    expect(await setScenarioChoice({ ...choice, chosen: false })).toMatchObject({ version: 3 });
    expect(mocks.setChoiceFor).toHaveBeenLastCalledWith({ client: "app" }, writer, choice, {
      chosen: false,
      rateAccess: true,
      commitSha: "0123456789abcdef0123456789abcdef01234567",
      today: "2026-11-24",
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
  });

  it("acts without rate access for a page on ?access=none, and refreshes nothing it refused", async () => {
    mocks.setChoiceFor.mockResolvedValue({ ok: false, reason: "no-rate-access" });
    expect(await setScenarioChoice({ ...choice, chosen: true, access: "none" })).toEqual({
      ok: false,
      reason: "no-rate-access",
    });
    expect(mocks.setChoiceFor).toHaveBeenCalledWith({ client: "app" }, writer, choice, {
      chosen: true,
      rateAccess: false,
      commitSha: "0123456789abcdef0123456789abcdef01234567",
      today: "2026-11-24",
    });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("refuses input that is not a valid choice, without touching the database", async () => {
    for (const input of [
      undefined,
      choice,
      { ...choice, chosen: "yes" },
      { ...choice, chosen: true, access: "all" },
      { ...choice, chosen: true, organizationId: valid.scenarioId },
    ]) {
      expect(await setScenarioChoice(input)).toEqual({ ok: false, reason: "invalid" });
    }
    expect(mocks.setChoiceFor).not.toHaveBeenCalled();
  });

  it("answers failed for an unexpected error, logging no values", async () => {
    mocks.setChoiceFor.mockRejectedValue(Object.assign(new Error("secret"), { code: "40P01" }));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await setScenarioChoice({ ...choice, chosen: true })).toEqual({
      ok: false,
      reason: "failed",
    });
    expect(log).toHaveBeenCalledWith("setScenarioChoice failed: Error 40P01");
  });
});

describe("previewScenarioChoice", () => {
  const scenarioId = valid.scenarioId;

  it("reads the revision that leaves for the member or the visitor, writing nothing", async () => {
    const preview = { ok: true, leaving: null };
    mocks.previewScenarioChoiceFor.mockResolvedValue(preview);
    expect(await previewScenarioChoice({ scenarioId })).toEqual(preview);
    expect(mocks.previewScenarioChoiceFor).toHaveBeenCalledWith(
      { client: "app" },
      mocks.member,
      mocks.visitor,
      { scenarioId },
      { rateAccess: true },
    );
    expect(mocks.refresh).not.toHaveBeenCalled();

    await previewScenarioChoice({ scenarioId, access: "none" });
    expect(mocks.previewScenarioChoiceFor.mock.calls[1]?.[4]).toEqual({ rateAccess: false });
  });

  it("refuses input that is not a valid request, and answers failed on an error", async () => {
    for (const input of [undefined, { scenarioId: "nope" }, { scenarioId, access: "all" }]) {
      expect(await previewScenarioChoice(input)).toEqual({ ok: false, reason: "invalid" });
    }
    expect(mocks.previewScenarioChoiceFor).not.toHaveBeenCalled();
    mocks.previewScenarioChoiceFor.mockRejectedValue(new Error("boom"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await previewScenarioChoice({ scenarioId })).toEqual({ ok: false, reason: "failed" });
    expect(log).toHaveBeenCalledWith("previewScenarioChoice failed: Error");
    log.mockRestore();
  });
});

describe("duplicateScenario", () => {
  const scenarioId = valid.scenarioId;
  const copy = "6d656d6f-0000-4000-8000-000000000299";

  it("duplicates for the request, with rate access, naming the copy in the page's locale", async () => {
    mocks.duplicateScenarioFor.mockResolvedValue({ ok: true, version: 1, scenarioId: copy });
    expect(await duplicateScenario({ scenarioId, locale: "es" })).toEqual({
      ok: true,
      version: 1,
      scenarioId: copy,
    });
    const [db, who, request, options] = mocks.duplicateScenarioFor.mock.calls[0] ?? [];
    expect([db, who, request]).toEqual([{ client: "app" }, writer, { scenarioId }]);
    expect(options.rateAccess).toBe(true);
    expect([options.suffix(1), options.suffix(2)]).toEqual([" (copia)", " (copia 2)"]);

    await duplicateScenario({ scenarioId, locale: "en" });
    const english = mocks.duplicateScenarioFor.mock.calls[1]?.[3];
    expect([english.suffix(1), english.suffix(3)]).toEqual([" (copy)", " (copy 3)"]);
  });

  it("makes the project's pages load again, so going back to one lists the copy", async () => {
    // The router keeps a page it leaves and shows it again on the way back, unless revalidated.
    mocks.duplicateScenarioFor.mockResolvedValue({ ok: true, version: 1, scenarioId: copy });
    await duplicateScenario({ scenarioId, locale: "es" });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/[locale]/(app)/projects/[id]", "page");

    mocks.revalidatePath.mockReset();
    mocks.duplicateScenarioFor.mockResolvedValue({ ok: false, reason: "too-many" });
    await duplicateScenario({ scenarioId, locale: "es" });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses input that is not a valid duplicate, without touching the database", async () => {
    for (const input of [
      undefined,
      { scenarioId: "nope", locale: "es" },
      { scenarioId, locale: "fr" },
      { scenarioId, locale: "es", access: "none" },
      { scenarioId, locale: "es", extra: true },
    ]) {
      expect(await duplicateScenario(input)).toEqual({ ok: false, reason: "invalid" });
    }
    expect(mocks.duplicateScenarioFor).not.toHaveBeenCalled();
  });

  it("answers failed for an unexpected error, logging no values", async () => {
    const error = Object.assign(new Error("duplicate key value (id)=(secret)"), { code: "23505" });
    mocks.duplicateScenarioFor.mockRejectedValue(error);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await duplicateScenario({ scenarioId, locale: "es" })).toEqual({
      ok: false,
      reason: "failed",
    });
    expect(log).toHaveBeenCalledWith("duplicateScenario failed: Error 23505");
    log.mockRestore();
  });
});

describe("saveRevision", () => {
  const request = { scenarioId: valid.scenarioId, baseVersion: 3 };
  const saved = {
    ok: true,
    version: 3,
    scenarioId: valid.scenarioId,
    revision: { id: "6d656d6f-0000-4000-8000-000000000901", number: 2 },
    reused: false,
  };

  it("saves for the request, with rate access, the deploy's commit and Madrid's day, and refreshes the page", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // 23:30 in UTC is already the next day in Madrid.
    vi.setSystemTime(new Date("2026-11-23T23:30:00Z"));
    mocks.saveRevisionFor.mockResolvedValue(saved);
    try {
      expect(await saveRevision(request)).toEqual(saved);
    } finally {
      vi.useRealTimers();
    }
    expect(mocks.saveRevisionFor).toHaveBeenCalledWith({ client: "app" }, writer, request, {
      rateAccess: true,
      commitSha: "0123456789abcdef0123456789abcdef01234567",
      today: "2026-11-24",
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("names no commit outside a deploy", async () => {
    mocks.env.VERCEL_GIT_COMMIT_SHA = undefined;
    mocks.saveRevisionFor.mockResolvedValue(saved);
    try {
      await saveRevision(request);
    } finally {
      mocks.env.VERCEL_GIT_COMMIT_SHA = "0123456789abcdef0123456789abcdef01234567";
    }
    expect(mocks.saveRevisionFor.mock.calls[0]?.[3]).toMatchObject({ commitSha: null });
  });

  it("acts without rate access for a page on ?access=none, and refreshes nothing it refused", async () => {
    mocks.saveRevisionFor.mockResolvedValue({ ok: false, reason: "no-rate-access" });
    expect(await saveRevision({ ...request, access: "none" })).toEqual({
      ok: false,
      reason: "no-rate-access",
    });
    expect(mocks.saveRevisionFor.mock.calls[0]?.[2]).toEqual(request);
    expect(mocks.saveRevisionFor.mock.calls[0]?.[3]).toMatchObject({ rateAccess: false });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("refuses input that is not a valid request, without touching the database", async () => {
    for (const input of [
      undefined,
      { scenarioId: valid.scenarioId },
      { ...request, baseVersion: 0 },
      { ...request, scenarioId: "delivery" },
      { ...request, access: "all" },
      { ...request, authorId: valid.scenarioId },
      { ...request, commitSha: "0123456789abcdef0123456789abcdef01234567" },
    ]) {
      expect(await saveRevision(input)).toEqual({ ok: false, reason: "invalid" });
    }
    expect(mocks.saveRevisionFor).not.toHaveBeenCalled();
  });

  it("answers failed for an unexpected error, logging no values", async () => {
    mocks.saveRevisionFor.mockRejectedValue(Object.assign(new Error("secret"), { code: "40001" }));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await saveRevision(request)).toEqual({ ok: false, reason: "failed" });
    expect(log).toHaveBeenCalledWith("saveRevision failed: Error 40001");
  });
});

describe("previewRevision", () => {
  const scenarioId = valid.scenarioId;

  it("reads the latest revision for the member or the visitor on Madrid's day, writing nothing", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // 23:30 in UTC is already the next day in Madrid.
    vi.setSystemTime(new Date("2026-11-23T23:30:00Z"));
    const preview = { ok: true, latest: null, same: false };
    mocks.previewRevisionFor.mockResolvedValue(preview);
    try {
      expect(await previewRevision({ scenarioId })).toEqual(preview);
    } finally {
      vi.useRealTimers();
    }
    expect(mocks.previewRevisionFor).toHaveBeenCalledWith(
      { client: "app" },
      mocks.member,
      mocks.visitor,
      { scenarioId },
      { rateAccess: true, today: "2026-11-24", signedIn: false },
    );
    expect(mocks.refresh).not.toHaveBeenCalled();

    await previewRevision({ scenarioId, access: "none" });
    expect(mocks.previewRevisionFor.mock.calls[1]?.[4]).toMatchObject({ rateAccess: false });
  });

  it("tells the database a signed-in account acts, which saving refuses the demo", async () => {
    mocks.previewRevisionFor.mockResolvedValue({ ok: false, reason: "signed-in" });
    mocks.cookies.firstWrite = "signed-in";
    try {
      expect(await previewRevision({ scenarioId })).toEqual({ ok: false, reason: "signed-in" });
    } finally {
      delete mocks.cookies.firstWrite;
    }
    expect(mocks.previewRevisionFor.mock.calls[0]?.[4]).toMatchObject({ signedIn: true });
  });

  it("refuses input that is not a valid request, and answers failed on an error", async () => {
    for (const input of [
      undefined,
      { scenarioId: "nope" },
      { scenarioId, access: "all" },
      { scenarioId, baseVersion: 1 },
    ]) {
      expect(await previewRevision(input)).toEqual({ ok: false, reason: "invalid" });
    }
    expect(mocks.previewRevisionFor).not.toHaveBeenCalled();
    mocks.previewRevisionFor.mockRejectedValue(new Error("boom"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await previewRevision({ scenarioId })).toEqual({ ok: false, reason: "failed" });
    expect(log).toHaveBeenCalledWith("previewRevision failed: Error");
    log.mockRestore();
  });
});
