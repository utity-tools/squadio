import { readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { DOCUMENTED_DECISIONS, RELEASES, releaseStatus } from "./changelog";

// The landing's «Novedades»: the last four versions, newest first, each published on the date of
// its GitHub release or still in progress; and the number of decisions the principles count.

describe("RELEASES", () => {
  it("lists four versions, newest first", () => {
    expect(RELEASES.map(({ version }) => version)).toEqual(["v0.7", "v0.6", "v0.5", "v0.4"]);
  });

  it("dates each published version by its GitHub release, each later than the next", () => {
    const dates = RELEASES.flatMap(({ published }) => (published ? [published] : []));
    expect(dates).toEqual(["2026-11-26", "2026-11-25", "2026-11-19"]);
  });

  it("has at most one version in progress, the newest", () => {
    const inProgress = RELEASES.filter((release) => releaseStatus(release) === "inProgress");
    expect(inProgress.length).toBeLessThanOrEqual(1);
    if (inProgress[0]) expect(inProgress[0]).toBe(RELEASES[0]);
  });
});

describe("releaseStatus", () => {
  it("is published with a date and in progress without one", () => {
    expect(releaseStatus({ published: "2026-11-26" })).toBe("published");
    expect(releaseStatus({ published: null })).toBe("inProgress");
  });
});

describe("DOCUMENTED_DECISIONS", () => {
  it("counts the ADRs in docs/adr, not the template", () => {
    const adrs = readdirSync(path.join(process.cwd(), "docs/adr")).filter(
      (name) => /^\d{4}-.+\.md$/.test(name) && !name.startsWith("0000-"),
    );
    expect(DOCUMENTED_DECISIONS).toBe(adrs.length);
  });
});
