import { describe, expect, it } from "vitest";

import { previewCostPerHour } from "./category-preview";

// The cost per hour the form shows while it is typed (docs/domain.md, "Formulas").

const typed = {
  salaryPeriod: "year",
  salary: "42.000",
  payments: "14",
  socialSecurity: "32",
  otherCosts: "2.500",
  manualCostPerHour: "",
} as const;
const preview = (changed: Partial<Record<keyof typeof typed, string>> = {}) =>
  previewCostPerHour({ ...typed, ...changed }, "es", 1550);

describe("previewCostPerHour", () => {
  it("works it out of the salary, the social security and the other costs", () => {
    // (42.000 × 1,32 + 2.500) ÷ 1.550
    expect(preview()).toEqual({ cents: 3738, manual: false });
  });

  it("counts a monthly salary by its payments", () => {
    expect(preview({ salaryPeriod: "month", salary: "3.000" })).toEqual(preview());
    expect(preview({ salaryPeriod: "month", salary: "3.000", payments: "12" })).toEqual({
      cents: 3227,
      manual: false,
    });
  });

  it("is the manual one when it is typed", () => {
    expect(preview({ manualCostPerHour: "41,5" })).toEqual({ cents: 4150, manual: true });
  });

  it.each([
    ["salary", ""],
    ["salary", "abc"],
    ["socialSecurity", ""],
    ["otherCosts", "x"],
    ["manualCostPerHour", "x"],
  ] as const)("has none while %s is «%s», never a cost of 0 (rule k)", (field, value) => {
    expect(preview({ [field]: value })).toBeNull();
  });

  it("reads the amounts in the page's locale", () => {
    expect(
      previewCostPerHour({ ...typed, salary: "42,000", otherCosts: "2,500" }, "en", 1550),
    ).toEqual(preview());
  });
});
