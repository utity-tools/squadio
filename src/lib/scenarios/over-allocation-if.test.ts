import { describe, expect, it } from "vitest";

import { hoursBasis } from "./basis.fixtures";
import { PM, SENIOR, personId, roster, seat, seatId, team } from "./change.fixtures";
import { overAllocationIf } from "./over-allocation-if";

// Rule c, as it would be after a change: Person 2 is at 60% on another project in one week of June.
const basis = {
  ...hoursBasis,
  commitments: [
    {
      id: seatId(90),
      projectId: "other",
      projectName: "Other project",
      personId: personId(2),
      allocation: 60,
      startDate: "2027-06-07",
      endDate: "2027-06-11",
    },
  ],
};
const state = { basis, roster, team };
const june = {
  start: "2027-06-07",
  end: "2027-06-13",
  figure: { percent: 160, over: true, aboveHundred: false },
  projects: [{ id: "other", name: "Other project" }],
};
const added = seat(6, { personId: personId(2), startDate: "2027-06-01", endDate: "2027-06-30" });

describe("the over-allocation a change would leave", () => {
  it("is that of the added assignment's person, week by week", () => {
    expect(overAllocationIf(state, [{ type: "add", member: added }], seatId(6))).toEqual([june]);
  });

  it("follows an edit's allocation and dates, with exactly 100% within the limit", () => {
    const weeks = (set: object) =>
      overAllocationIf(
        { ...state, team: [...team, added] },
        [{ type: "edit", id: seatId(6), set }],
        seatId(6),
      );
    expect(weeks({ allocation: 40 })).toEqual([]);
    expect(weeks({ allocation: 50 })).toHaveLength(1);
    expect(weeks({ startDate: "2027-06-14" })).toEqual([]);
    expect(weeks({ personId: null })).toEqual([]);
  });

  it("is today's when nothing would change", () => {
    expect(overAllocationIf({ ...state, team: [...team, added] }, [], seatId(6))).toEqual([june]);
  });

  it("is none for an open role, or for a change that would be refused", () => {
    const add = (overrides: object) =>
      overAllocationIf(state, [{ type: "add", member: { ...added, ...overrides } }], seatId(6));
    expect(add({ personId: null })).toEqual([]);
    // Another category's, already on the team, or a year the calendar has no holidays of.
    expect(add({ categoryId: PM })).toEqual([]);
    expect(add({ categoryId: SENIOR, personId: personId(1) })).toEqual([]);
    expect(add({ startDate: "2199-01-01", endDate: "2199-01-31" })).toEqual([]);
  });

  it("is none for an assignment the team does not have", () => {
    expect(overAllocationIf(state, [], seatId(9))).toEqual([]);
  });
});
