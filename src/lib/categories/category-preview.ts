import type { AmountLocale } from "@/lib/money/euros";

import { categoryFormSchema } from "./category-form";
import { summarizeCategory } from "./category-summary";

/** What the category form holds that its cost per hour comes from, as it is typed. */
export type TypedCost = {
  salaryPeriod: string;
  salary: string;
  payments: string;
  socialSecurity: string;
  otherCosts: string;
  manualCostPerHour: string;
};

/**
 * The cost per hour the typed rate would give, read and worked out as a save does, or null while
 * something is missing or does not read: never a cost of 0 (rule k).
 */
export function previewCostPerHour(
  typed: TypedCost,
  locale: AmountLocale,
  netAnnualHours: number,
): { cents: number; manual: boolean } | null {
  // Neither the name nor the sell rate takes part in the cost.
  const read = categoryFormSchema(locale).safeParse({ ...typed, name: "-", sellRate: "0" });
  if (!read.success) return null;
  const summary = summarizeCategory(read.data.rate, netAnnualHours);
  if (summary.status === "pending") return null;
  return { cents: summary.costPerHourCents, manual: summary.manualCostPerHour };
}
