// @vitest-environment node
// The editor's team notices (design system, E-09): one list over the team, one notice per problem,
// ordered by severity. Red blocks, amber warns, grey informs.
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { SummaryWarning } from "@/lib/summary/summary";

import { type TeamNotice, type TeamNoticesInput, teamNotices } from "./team-notices";

const period = { start: "2027-04-01", end: "2027-12-31" };

const seat = (
  id: string,
  person: string | null,
  startDate = period.start,
  endDate = period.end,
  personId = person ?? "",
) => ({
  id,
  person: person === null ? null : { id: personId, name: person },
  startDate,
  endDate,
});

const week = (start: string) => ({ start });

const input = (overrides: Partial<TeamNoticesInput> = {}): TeamNoticesInput => ({
  team: [seat("a", "Marc Oliva"), seat("b", null)],
  plannedPeriod: period,
  overAllocated: new Map(),
  warnings: [],
  locked: null,
  ...overrides,
});

const kinds = (notices: TeamNotice[]) => notices.map(({ kind }) => kind);

describe("teamNotices", () => {
  it("has nothing to say about a sound team", () => {
    expect(teamNotices(input())).toEqual([]);
  });

  it("blocks on a missing cost, naming the categories, in red", () => {
    const warnings: SummaryWarning[] = [
      { code: "missingRate", categories: ["Senior", "Junior"], sellRates: false },
    ];
    expect(teamNotices(input({ warnings }))).toEqual([
      { kind: "missingRate", tone: "bad", categories: ["Senior", "Junior"], sellRates: false },
    ]);
  });

  it("warns, in amber, of the other money warnings", () => {
    const warnings: SummaryWarning[] = [
      { code: "budgetCapExceeded", revenueCents: 120_000_00, budgetCapCents: 100_000_00 },
      { code: "missingPeriod" },
      { code: "missingPrice" },
    ];
    expect(teamNotices(input({ warnings }))).toEqual([
      { kind: "missingPrice", tone: "warn" },
      { kind: "missingPeriod", tone: "warn" },
      {
        kind: "budgetCapExceeded",
        tone: "warn",
        revenueCents: 120_000_00,
        budgetCapCents: 100_000_00,
      },
    ]);
  });

  it("names the over-allocated person, counts the weeks and points at the first assignment", () => {
    const overAllocated = new Map([
      ["b2", [week("2027-05-03")]],
      ["a", [week("2027-05-03"), week("2027-05-10")]],
    ]);
    const team = [seat("a", "Marc Oliva"), seat("b", null), seat("b2", "Marc Oliva")];
    expect(teamNotices(input({ team, overAllocated }))).toEqual([
      { kind: "overAllocation", tone: "warn", people: ["Marc Oliva"], weeks: 2, first: "a" },
    ]);
  });

  it("lists each over-allocated person once, in the team's order", () => {
    const overAllocated = new Map([
      ["c", [week("2027-06-07")]],
      ["a", [week("2027-05-03")]],
    ]);
    const team = [seat("a", "Marc Oliva"), seat("c", "Ana Ruiz")];
    expect(teamNotices(input({ team, overAllocated }))).toEqual([
      {
        kind: "overAllocation",
        tone: "warn",
        people: ["Marc Oliva", "Ana Ruiz"],
        weeks: 2,
        first: "a",
      },
    ]);
  });

  it("counts two people who share a name as two", () => {
    const overAllocated = new Map([
      ["a", [week("2027-05-03")]],
      ["c", [week("2027-05-03")]],
    ]);
    const team = [
      seat("a", "Marc Oliva", period.start, period.end, "p1"),
      seat("c", "Marc Oliva", period.start, period.end, "p2"),
    ];
    expect(teamNotices(input({ team, overAllocated }))).toEqual([
      {
        kind: "overAllocation",
        tone: "warn",
        people: ["Marc Oliva", "Marc Oliva"],
        weeks: 1,
        first: "a",
      },
    ]);
  });

  it("ignores flags of assignments no longer in the team", () => {
    const overAllocated = new Map([["gone", [week("2027-05-03")]]]);
    expect(teamNotices(input({ overAllocated }))).toEqual([]);
  });

  it("counts the assignments outside the period and points at the first", () => {
    const team = [
      seat("a", "Marc Oliva"),
      seat("b", null, "2027-03-01", "2027-06-30"),
      seat("c", "Ana Ruiz", "2027-05-01", "2028-01-31"),
    ];
    expect(teamNotices(input({ team }))).toEqual([
      { kind: "outsidePeriod", tone: "warn", count: 2, first: "b" },
    ]);
  });

  it("says how much of the period the team leaves uncovered, pointing at the side's assignment", () => {
    const late = [seat("a", "Marc Oliva", "2027-05-01"), seat("b", null, "2027-04-11")];
    expect(teamNotices(input({ team: late }))).toEqual([
      { kind: "uncoveredPeriod", tone: "warn", startsLate: 10, endsEarly: null, first: "b" },
    ]);
    const early = [
      seat("a", "Marc Oliva", period.start, "2027-12-21"),
      seat("b", null, period.start, "2027-11-30"),
    ];
    expect(teamNotices(input({ team: early }))).toEqual([
      { kind: "uncoveredPeriod", tone: "warn", startsLate: null, endsEarly: 10, first: "a" },
    ]);
  });

  it("flags nothing about the period without one", () => {
    const team = [seat("a", "Marc Oliva", "2020-01-01", "2020-01-31")];
    expect(teamNotices(input({ team, plannedPeriod: null }))).toEqual([]);
  });

  it("informs, in grey, that the team is locked, and why", () => {
    expect(teamNotices(input({ locked: "revision" }))).toEqual([
      { kind: "locked", tone: "plain", reason: "revision" },
    ]);
    expect(teamNotices(input({ locked: "viewer" }))).toEqual([
      { kind: "locked", tone: "plain", reason: "viewer" },
    ]);
  });

  it("orders by severity: what blocks, then what warns, then what informs", () => {
    const notices = teamNotices(
      input({
        team: [seat("a", "Marc Oliva", "2027-03-01")],
        overAllocated: new Map([["a", [week("2027-05-03")]]]),
        warnings: [
          { code: "missingPrice" },
          { code: "missingRate", categories: ["Senior"], sellRates: true },
        ],
        locked: "revision",
      }),
    );
    expect(kinds(notices)).toEqual([
      "missingRate",
      "missingPrice",
      "overAllocation",
      "outsidePeriod",
      "locked",
    ]);
  });

  it("never puts a lighter notice before a heavier one", () => {
    const rank = { bad: 0, warn: 1, plain: 2 } as const;
    const warningArb = fc.constantFrom<SummaryWarning>(
      { code: "missingRate", categories: ["Senior"], sellRates: false },
      { code: "missingPrice" },
      { code: "missingPeriod" },
      { code: "budgetCapExceeded", revenueCents: 2, budgetCapCents: 1 },
    );
    fc.assert(
      fc.property(
        fc.uniqueArray(warningArb, { selector: ({ code }) => code }),
        fc.constantFrom(null, "revision" as const, "viewer" as const),
        fc.boolean(),
        (warnings, locked, over) => {
          const notices = teamNotices(
            input({
              warnings,
              locked,
              overAllocated: over ? new Map([["a", [week("2027-05-03")]]]) : new Map(),
            }),
          );
          const ranks = notices.map(({ tone }) => rank[tone]);
          expect(ranks).toEqual([...ranks].sort((x, y) => x - y));
          expect(notices).toHaveLength(warnings.length + (locked ? 1 : 0) + (over ? 1 : 0));
        },
      ),
    );
  });
});
