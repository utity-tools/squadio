"use client";

import { ChevronRightIcon, UploadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { TermInfo, useSummaryFormat } from "@/components/summary/summary-format";
import { buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Panel, PanelTitle } from "@/components/ui/panel";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { Link } from "@/i18n/navigation";
import { summarizeCategory } from "@/lib/categories/category-summary";
import type { PricingModel } from "@/lib/projects/new-project";
import type { CategoryRateValues } from "@/lib/categories/category-form";
import { type HeadcountPerson, findSmallCategories } from "@/lib/rates/small-categories";

import { CategorySheet, type SaveCategoryAction } from "./category-sheet";

type CategoryCostsProps = {
  netAnnualHours: number;
  /** The organization's categories, by name; a category without a rate has `rate: null`. */
  categories: { id: string; name: string; rate: CategoryRateValues | null }[];
  /** Everyone rule j counts, for the small-category warning. */
  people: HeadcountPerson[];
  pricingModel: PricingModel;
  /** Only a signed-in member with rate access may write a rate (ADR 0005); none for others. */
  action: SaveCategoryAction | null;
};

/**
 * «Categorías y costes» (board 06): the organization's categories with their fully loaded cost,
 * cost per hour and sell rate, read only with rate access. A category without a rate is pending
 * (rule k); one with 1 or 2 active people warns that its cost may reveal a salary (rule j). It
 * folds under its title, which counts what needs attention (ADR 0017); with nothing to fold yet,
 * it starts open.
 */
export function CategoryCosts({
  netAnnualHours,
  categories,
  people,
  pricingModel,
  action,
}: CategoryCostsProps) {
  const t = useTranslations("Project.categories");
  const { euros, cents } = useSummaryFormat();
  const titleId = useId();
  // The first render's: a category saved later never folds it.
  const [startsOpen] = useState(categories.length === 0);
  const say = useToast();
  const onSaved = (name: string) => say({ tone: "done", text: t("saved", { name }) });
  const small = new Set(findSmallCategories(people).map((category) => category.categoryId));
  const pendingCount = categories.filter(
    ({ rate }) => summarizeCategory(rate, netAnnualHours).status !== "complete",
  ).length;
  const smallCount = categories.filter(({ id }) => small.has(id)).length;
  const perHour = (amount: number) => t("perHour", { amount: cents(amount) });

  return (
    <Panel aria-labelledby={titleId}>
      <details open={startsOpen} className="group/costs">
        <summary className="flex min-h-8 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 rounded-md [&::-webkit-details-marker]:hidden">
          <ChevronRightIcon
            aria-hidden
            className="size-4 text-muted-foreground transition-transform duration-(--duration-fast) group-open/costs:rotate-90 motion-reduce:transition-none"
          />
          <PanelTitle id={titleId}>{t("title")}</PanelTitle>
          <span className="text-small text-muted-foreground">
            {t("count", { count: categories.length })}
          </span>
          {pendingCount > 0 && (
            <Chip tone="pending">{t("pendingCount", { count: pendingCount })}</Chip>
          )}
          {smallCount > 0 && <Chip tone="warn">{t("smallCount", { count: smallCount })}</Chip>}
        </summary>
        <div className="flex flex-col gap-3 pt-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="min-w-0 flex-1 basis-64 text-small text-muted-foreground">
              {t("description")}
            </p>
            {action && (
              <div className="flex flex-wrap items-center gap-2">
                {/* ADR 0016: or bring them all from a spreadsheet. */}
                <Link href="/import" className={buttonVariants({ variant: "outline" })}>
                  <UploadIcon aria-hidden="true" />
                  {t("import")}
                </Link>
                <CategorySheet action={action} netAnnualHours={netAnnualHours} onSaved={onSaved} />
              </div>
            )}
          </div>

          {categories.length === 0 ? (
            <p className="text-body text-muted-foreground">{t("empty")}</p>
          ) : (
            <>
              {/* Narrow windows scroll the table: the keyboard reaches the scroller, so every column. */}
              <div
                role="group"
                aria-labelledby={titleId}
                tabIndex={0}
                className="overflow-x-auto rounded-lg"
              >
                <Table aria-labelledby={titleId} className="min-w-140">
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">{t("columns.category")}</TableHead>
                      <TableHead scope="col" numeric>
                        <TermInfo term="fullyLoaded" name={t("columns.fullyLoaded")} />
                        {t("columns.fullyLoaded")}
                      </TableHead>
                      <TableHead scope="col" numeric>
                        <TermInfo term="costPerHour" name={t("columns.costPerHour")} />
                        {t("columns.costPerHour")}
                      </TableHead>
                      <TableHead scope="col" numeric>
                        {t("columns.sellRate")}
                      </TableHead>
                      {action && (
                        <TableHead scope="col">
                          <span className="sr-only">{t("columns.actions")}</span>
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {categories.map((category) => {
                      const summary = summarizeCategory(category.rate, netAnnualHours);
                      return (
                        <TableRow key={category.id}>
                          <TableCell className="wrap-anywhere">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="font-semibold">{category.name}</span>
                              {summary.status === "complete" ? (
                                <span className="sr-only">{t("complete")}</span>
                              ) : (
                                <Chip tone="pending">{t("pending")}</Chip>
                              )}
                              {small.has(category.id) && <Chip tone="warn">{t("small")}</Chip>}
                            </span>
                            {summary.status !== "complete" && (
                              <span className="block text-small text-muted-foreground">
                                {t("missingCost")}
                              </span>
                            )}
                            {small.has(category.id) && (
                              <span className="block text-small text-muted-foreground">
                                {t("smallReason")}
                              </span>
                            )}
                          </TableCell>
                          {summary.status === "complete" ? (
                            <>
                              <TableCell numeric>{euros(summary.fullyLoadedCents)}</TableCell>
                              <TableCell numeric>
                                {perHour(summary.costPerHourCents)}
                                {summary.manualCostPerHour && (
                                  <span className="ms-1 font-sans text-caption text-muted-foreground">
                                    ({t("manual")})
                                  </span>
                                )}
                              </TableCell>
                              <TableCell numeric>{perHour(summary.sellRateCents)}</TableCell>
                            </>
                          ) : (
                            <>
                              <TableCell numeric aria-label={t("pending")}>
                                —
                              </TableCell>
                              <TableCell numeric aria-label={t("pending")}>
                                —
                              </TableCell>
                              <TableCell numeric aria-label={t("pending")}>
                                —
                              </TableCell>
                            </>
                          )}
                          {action && (
                            <TableCell className="text-end">
                              <CategorySheet
                                action={action}
                                netAnnualHours={netAnnualHours}
                                category={category}
                                small={small.has(category.id)}
                                onSaved={onSaved}
                              />
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <p className="text-small text-muted-foreground">{t(`note.${pricingModel}`)}</p>
            </>
          )}
        </div>
      </details>
    </Panel>
  );
}
