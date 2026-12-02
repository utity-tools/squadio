import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { scenarioRows } from "./scenario-rows";

// I-04: a project's scenarios as rows. The chosen one first; each alternative hangs from the
// scenario it was derived from; the rest keep their order. Synthetic ids.

type Row = { id: string; chosen: boolean };
const s = (id: string, chosen = false): Row => ({ id, chosen });
const ids = (rows: ReturnType<typeof scenarioRows<Row>>) =>
  rows.map(({ scenario, hangs }) => (hangs ? `  ${scenario.id}` : scenario.id));

describe("scenarioRows", () => {
  it("puts the chosen scenario first, with its alternatives hanging from it", () => {
    const sources = new Map([["a2", "a"]]);
    expect(ids(scenarioRows([s("b"), s("a", true), s("a2")], sources))).toEqual(["a", "  a2", "b"]);
  });

  it("hangs each alternative from its own source, even when none is chosen", () => {
    const sources = new Map([
      ["b2", "b"],
      ["a2", "a"],
    ]);
    expect(ids(scenarioRows([s("a"), s("b"), s("b2"), s("a2")], sources))).toEqual([
      "a",
      "  a2",
      "b",
      "  b2",
    ]);
  });

  it("hangs an alternative of an alternative under the same scenario, after its source", () => {
    const sources = new Map([
      ["a2", "a"],
      ["a3", "a2"],
      ["a4", "a"],
    ]);
    expect(ids(scenarioRows([s("a"), s("a2"), s("a4"), s("a3")], sources))).toEqual([
      "a",
      "  a2",
      "  a3",
      "  a4",
    ]);
  });

  it("keeps an alternative on its own when its source is gone, or is the chosen one itself", () => {
    const sources = new Map([
      ["x", "deleted"],
      ["c", "a"],
    ]);
    expect(ids(scenarioRows([s("a"), s("x"), s("c", true)], sources))).toEqual(["c", "a", "x"]);
  });

  it("returns every scenario exactly once, the chosen one first", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 0, max: 30 }), { minLength: 0, maxLength: 12 }),
        fc.array(fc.tuple(fc.nat(11), fc.nat(11))),
        fc.option(fc.nat(11)),
        (numbers, links, chosenAt) => {
          const scenarios = numbers.map((n, index) => s(`s${n}`, index === chosenAt));
          const sources = new Map(
            links.flatMap(([from, to]) => {
              const a = scenarios[from];
              const b = scenarios[to];
              return a && b ? [[a.id, b.id] as const] : [];
            }),
          );
          const rows = scenarioRows(scenarios, sources);
          expect(rows.map(({ scenario }) => scenario.id).sort()).toEqual(
            scenarios.map(({ id }) => id).sort(),
          );
          const chosen = scenarios.find((scenario) => scenario.chosen);
          if (chosen) expect(rows[0]).toEqual({ scenario: chosen, hangs: false });
        },
      ),
    );
  });
});
