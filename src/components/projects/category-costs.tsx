"use client";

import { ChevronRightIcon, UploadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

import { TermInfo, useSummaryFormat } from "@/components/summary/summary-format";
import { buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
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
 * it starts open. Its head is a card's (I-06); adding and importing sit at its foot.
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
  const fold = useRef<HTMLDetailsElement>(null);
  // A pending result's «Completar en el proyecto» leads here (E-03): the fold opens for it.
  useEffect(() => {
    const openIfLedHere = () => {
      if (window.location.hash === "#costs" && fold.current) fold.current.open = true;
    };
    openIfLedHere();
    window.addEventListener("hashchange", openIfLedHere);
    return () => window.removeEventListener("hashchange", openIfLedHere);
  }, []);
  const say = useToast();
  const onSaved = (name: string) => say({ tone: "done", text: t("saved", { name }) });
  const small = new Set(findSmallCategories(people).map((category) => category.categoryId));
  const pendingCount = categories.filter(
    ({ rate }) => summarizeCategory(rate, netAnnualHours).status !== "complete",
  ).length;
  const smallCount = categories.filter(({ id }) => small.has(id)).length;
  const perHour = (amount: number) => t("perHour", { amount: cents(amount) });

  const adding = action && (
    <div className="flex flex-wrap items-center gap-2">
      <CategorySheet action={action} netAnnualHours={netAnnualHours} onSaved={onSaved} />
      {/* ADR 0016: or bring them all from a spreadsheet. */}
      <Link href="/import" className={buttonVariants({ variant: "ghost", size: "sm" })}>
        <UploadIcon aria-hidden="true" />
        {t("import")}
      </Link>
    </div>
  );

  return (
    // `costs`: where a scenario's pending result leads to complete it (E-03).
    <section
      id="costs"
      aria-labelledby={titleId}
      className="flex min-w-0 flex-col rounded-xl border bg-card text-card-foreground"
    >
      <details ref={fold} open={startsOpen} className="group/costs">
        {/* I-06: the card's head, 3.5 rem high, counts what needs attention. */}
        <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-4 py-2 [&::-webkit-details-marker]:hidden">
          <ChevronRightIcon
            aria-hidden
            className="size-4 text-muted-foreground transition-transform duration-(--duration-fast) group-open/costs:rotate-90 motion-reduce:transition-none"
          />
          <h2 id={titleId} className="font-heading text-heading font-semibold">
            {t("title")}
          </h2>
          <span className="flex-1 text-small text-muted-foreground">
            {t("count", { count: categories.length })}
          </span>
          {pendingCount > 0 && (
            <Chip tone="pending">{t("pendingCount", { count: pendingCount })}</Chip>
          )}
          {smallCount > 0 && <Chip tone="warn">{t("smallCount", { count: smallCount })}</Chip>}
        </summary>
        <div className="flex flex-col gap-4 border-t p-4">
          <p className="text-small text-muted-foreground">{t("description")}</p>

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
                      const complete = summary.status === "complete";
                      return (
                        <TableRow key={category.id}>
                          <TableCell className="wrap-anywhere">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="font-semibold">{category.name}</span>
                              {complete && <span className="sr-only">{t("complete")}</span>}
                              {small.has(category.id) && <Chip tone="warn">{t("small")}</Chip>}
                            </span>
                            {small.has(category.id) && (
                              <span className="block text-small text-muted-foreground">
                                {t("smallReason")}
                              </span>
                            )}
                          </TableCell>
                          {complete ? (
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
                            // Never at 0: what it misses, in one cell (rule k).
                            <TableCell colSpan={3} className="text-status-warn-text">
                              {t("missingCost")}
                            </TableCell>
                          )}
                          {action && (
                            <TableCell className="text-end">
                              <CategorySheet
                                action={action}
                                netAnnualHours={netAnnualHours}
                                category={category}
                                small={small.has(category.id)}
                                pending={!complete}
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
          {adding}
        </div>
      </details>
    </section>
  );
}
