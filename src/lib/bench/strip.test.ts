// @vitest-environment node
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { STRIP_WEEKS, stripWindow } from "./strip";

// E-05: a bench card shows twelve weeks of the scenario, from the current one when it falls in.

const weeksFrom = (count: number) =>
  Array.from({ length: count }, (_, index) => {
    const start = new Date(Date.UTC(2027, 0, 4 + 7 * index));
    const end = new Date(Date.UTC(2027, 0, 10 + 7 * index));
    return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
  });

describe("stripWindow", () => {
  it("starts at the week holding the day, when the scenario has it", () => {
    // 2027-02-03 is in the fifth week, from 1 February.
    expect(stripWindow(weeksFrom(30), "2027-02-03")).toEqual({ from: 4, to: 16 });
  });

  it("starts at the first week when the scenario has not begun", () => {
    expect(stripWindow(weeksFrom(30), "2026-12-01")).toEqual({ from: 0, to: 12 });
  });

  it("shows the last twelve weeks when the scenario is over, or near its end", () => {
    expect(stripWindow(weeksFrom(30), "2028-01-01")).toEqual({ from: 18, to: 30 });
    expect(stripWindow(weeksFrom(30), weeksFrom(30)[27]!.start)).toEqual({ from: 18, to: 30 });
  });

  it("shows every week of a shorter scenario", () => {
    expect(stripWindow(weeksFrom(5), "2027-02-03")).toEqual({ from: 0, to: 5 });
    expect(stripWindow([], "2027-02-03")).toEqual({ from: 0, to: 0 });
  });

  it("always shows as many weeks as fit, the day's week among them when the scenario has it", () => {
    fc.assert(
      fc.property(fc.nat(60), fc.integer({ min: -10, max: 70 }), (count, offset) => {
        const weeks = weeksFrom(count);
        const day = new Date(Date.UTC(2027, 0, 4 + 7 * offset + 3)).toISOString().slice(0, 10);
        const { from, to } = stripWindow(weeks, day);
        expect(to - from).toBe(Math.min(count, STRIP_WEEKS));
        expect(from).toBeGreaterThanOrEqual(0);
        expect(to).toBeLessThanOrEqual(count);
        if (offset >= 0 && offset < count) {
          expect(offset).toBeGreaterThanOrEqual(from);
          expect(offset).toBeLessThan(to);
        }
      }),
    );
  });
});
