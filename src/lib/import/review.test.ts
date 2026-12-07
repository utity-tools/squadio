import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { checkCategoryRows } from "./categories";
import { type ColumnMatch, fieldsOf, type MatchedRow } from "./columns";
import { MAX_IMPORT_BYTES } from "./csv";
import {
  columnExamples,
  countByStatus,
  fieldAt,
  firstTab,
  inTab,
  issueAfter,
  issuePlaces,
  shownIssues,
  withCell,
  withColumn,
  withField,
  columnLabels,
  unusedColumns,
} from "./review";

// The import page's steps work on these: which field a column feeds, its examples, a cell fixed in
// the review, and what each row shows.

const EMPTY = {
  name: "",
  grossAnnualSalary: "",
  socialSecurity: "",
  otherYearlyCosts: "",
  sellRate: "",
  manualCostPerHour: "",
};
const row = (number: number, cells: Partial<typeof EMPTY>): MatchedRow<"categories"> => ({
  row: number,
  cells: { ...EMPTY, ...cells },
  cellCountMatches: true,
});

describe("MAX_IMPORT_BYTES", () => {
  it("holds 500 long rows and stays small enough to read in the browser", () => {
    expect(MAX_IMPORT_BYTES).toBe(1024 * 1024);
  });
});

describe("withColumn and fieldAt", () => {
  it("matches a field to a column and takes it from any other column", () => {
    const columns = withColumn<"categories">({ name: 0, sellRate: 2 }, 3, "name");
    expect(columns).toEqual({ name: 3, sellRate: 2 });
    expect(fieldAt(columns, 3)).toBe("name");
    expect(fieldAt(columns, 0)).toBeUndefined();
  });

  it("leaves a column out, and replaces the field a column fed", () => {
    expect(withColumn<"categories">({ name: 0, sellRate: 2 }, 2, null)).toEqual({ name: 0 });
    expect(withColumn<"categories">({ name: 0, sellRate: 2 }, 2, "socialSecurity")).toEqual({
      name: 0,
      socialSecurity: 2,
    });
  });
});

describe("withField", () => {
  it("gives a field a column, taking it from the field that had it", () => {
    expect(withField<"categories">({ name: 0, sellRate: 2 }, "socialSecurity", 1)).toEqual({
      name: 0,
      socialSecurity: 1,
      sellRate: 2,
    });
    expect(withField<"categories">({ name: 0, sellRate: 2 }, "name", 2)).toEqual({ name: 2 });
  });

  it("leaves a field without a column", () => {
    expect(withField<"categories">({ name: 0, sellRate: 2 }, "sellRate", null)).toEqual({
      name: 0,
    });
  });

  it("never lets two fields read the same column", () => {
    const field = fc.constantFrom(...fieldsOf("categories"));
    const change = fc.tuple(field, fc.option(fc.nat({ max: 5 }), { nil: null }));
    fc.assert(
      fc.property(fc.array(change, { maxLength: 30 }), (changes) => {
        let columns: ColumnMatch<"categories"> = {};
        for (const [name, index] of changes) {
          columns = withField(columns, name, index);
          expect(columns[name] ?? null).toBe(index);
        }
        const used = Object.values(columns);
        expect(new Set(used).size).toBe(used.length);
      }),
    );
  });
});

describe("unusedColumns", () => {
  it("lists the file's columns no field reads, in order", () => {
    expect(unusedColumns<"categories">(5, { name: 3, sellRate: 0 })).toEqual([1, 2, 4]);
    expect(unusedColumns<"categories">(2, { name: 0, sellRate: 1 })).toEqual([]);
  });
});

describe("columnLabels", () => {
  it("tells apart two columns with the same name by their position", () => {
    expect(columnLabels(["nombre", "area", "Nombre", ""])).toEqual([
      "nombre (1)",
      "area",
      "Nombre (3)",
      null,
    ]);
  });
});

describe("columnExamples", () => {
  it("gives the first non-empty cells of a column", () => {
    const rows = [
      { row: 2, cells: ["Senior Developer", ""], cellCountMatches: true },
      { row: 3, cells: ["Project Manager", "70"], cellCountMatches: true },
      { row: 4, cells: ["QA Engineer", "45"], cellCountMatches: true },
    ];
    expect(columnExamples(rows, 0)).toEqual(["Senior Developer", "Project Manager"]);
    expect(columnExamples(rows, 1)).toEqual(["70", "45"]);
    expect(columnExamples(rows, 5)).toEqual([]);
  });
});

describe("withCell", () => {
  it("fixes one cell of one row, trimmed, and leaves the rest as they were", () => {
    const rows = [row(2, { name: "QA" }), row(3, { name: "UX", socialSecurity: "131" })];
    const fixed = withCell(rows, 3, "socialSecurity", " 31 ");
    expect(fixed[1]?.cells).toEqual({ ...EMPTY, name: "UX", socialSecurity: "31" });
    expect(fixed[0]).toBe(rows[0]);
  });
});

describe("shownIssues and countByStatus", () => {
  it("shows only the errors of a row that has some, else its warnings", () => {
    const check = checkCategoryRows(
      [
        // A new category without its sell rate: an error, plus the template's warnings.
        row(2, { name: "QA Engineer", grossAnnualSalary: "38.000" }),
        row(3, { name: "UX Designer", grossAnnualSalary: "40.000", sellRate: "55" }),
        row(4, {
          name: "PM",
          grossAnnualSalary: "55.000",
          socialSecurity: "31",
          otherYearlyCosts: "3.000",
          sellRate: "70",
        }),
      ],
      [],
      "es",
    );
    const [error, warning, ready] = check.rows;
    expect(error?.warnings.length).toBeGreaterThan(0);
    expect(shownIssues(error!).map((issue) => issue.code)).toEqual(["required-for-rate"]);
    expect(shownIssues(warning!).map((issue) => issue.code)).toEqual([
      "template-social-security",
      "template-other-costs",
    ]);
    expect(shownIssues(ready!)).toEqual([]);
    expect(countByStatus(check.rows)).toEqual({ ready: 1, warning: 1, error: 1 });
  });
});

describe("the review's tabs", () => {
  it("open on the errors, else the warnings, else every row", () => {
    expect(firstTab({ error: 1, warning: 2, ready: 3 })).toBe("error");
    expect(firstTab({ error: 0, warning: 2, ready: 3 })).toBe("warning");
    expect(firstTab({ error: 0, warning: 0, ready: 3 })).toBe("all");
  });

  it("hold the rows of their status, or every row", () => {
    expect(inTab("error", "error")).toBe(true);
    expect(inTab("error", "warning")).toBe(false);
    expect(inTab("all", "ready")).toBe(true);
  });
});

describe("issuePlaces and issueAfter", () => {
  const fields = ["name", "sellRate"] as const;
  const rows = [
    {
      row: 2,
      errors: [
        { code: "required", column: "sellRate" },
        { code: "required", column: "name" },
        { code: "too-long", column: "name" },
      ],
      warnings: [],
    },
    // A column the file does not have, and the row's shape, have no cell to fix.
    {
      row: 4,
      errors: [{ code: "cell-count", column: null }],
      warnings: [{ code: "template-other-costs", column: "name" }],
    },
    { row: 5, errors: [], warnings: [{ code: "template-other-costs", column: "name" }] },
    { row: 6, errors: [], warnings: [] },
  ] as unknown as Parameters<typeof issuePlaces<(typeof fields)[number]>>[0];
  const places = issuePlaces(rows, fields);

  it("lists each place once, in reading order, the row itself after its cells", () => {
    expect(places).toEqual([
      { row: 2, field: "name" },
      { row: 2, field: "sellRate" },
      { row: 4, field: null },
      { row: 5, field: "name" },
    ]);
  });

  it("starts at the first or the last", () => {
    expect(issueAfter(places, fields, null, 1)).toEqual({ row: 2, field: "name" });
    expect(issueAfter(places, fields, null, -1)).toEqual({ row: 5, field: "name" });
  });

  it("walks them and wraps around", () => {
    const from = { row: 2, field: "sellRate" } as const;
    expect(issueAfter(places, fields, from, 1)).toEqual({ row: 4, field: null });
    expect(issueAfter(places, fields, from, -1)).toEqual({ row: 2, field: "name" });
    expect(issueAfter(places, fields, { row: 5, field: "name" }, 1)).toEqual(places[0]);
    expect(issueAfter(places, fields, { row: 2, field: "name" }, -1)).toEqual(places[3]);
  });

  it("goes on from a place that has just been fixed", () => {
    const fixed = places.slice(1);
    expect(issueAfter(fixed, fields, { row: 2, field: "name" }, 1)).toEqual(places[1]);
    expect(issueAfter([], fields, { row: 2, field: "name" }, 1)).toBeNull();
  });
});
