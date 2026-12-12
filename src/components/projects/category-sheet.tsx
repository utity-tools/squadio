"use client";

import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, type ReactNode, useId, useState, useTransition } from "react";

import type { SaveCategoryState } from "@/app/[locale]/(app)/projects/[id]/actions";
import { useSummaryFormat } from "@/components/summary/summary-format";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, type FieldControlProps, controlClassName } from "@/components/ui/field";
import { FormPanel, FormSheetContent } from "@/components/ui/form-layout";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { Sheet, SheetClose, SheetTrigger } from "@/components/ui/sheet";
import { UnitInput } from "@/components/ui/unit-input";
import { answered } from "@/lib/actions/answered";
import {
  type CategoryRateValues,
  MAX_CATEGORY_NAME,
  PAYMENTS,
  SALARY_PERIODS,
  categoryFormValues,
} from "@/lib/categories/category-form";
import { type TypedCost, previewCostPerHour } from "@/lib/categories/category-preview";
import { cn } from "@/lib/utils";

export type SaveCategoryAction = (
  previous: SaveCategoryState,
  form: FormData,
) => Promise<SaveCategoryState>;

const INITIAL: SaveCategoryState = { saved: null, error: null, errors: {} };
const FAILED: SaveCategoryState = { saved: null, error: "failed", errors: {} };

const hidden = (chunks: ReactNode) => <span className="sr-only">{chunks}</span>;

type CategorySheetProps = {
  action: SaveCategoryAction;
  /** Config's, which turn the year's cost into the hour's. */
  netAnnualHours: number;
  /** The category to edit, with its id and its rate if it has one; none to add one. */
  category?: { id: string; name: string; rate: CategoryRateValues | null };
  /** Told the name of the category once it is saved, for the page to say it. */
  onSaved?: (name: string) => void;
  /** 1 or 2 active people share it: its rate may reveal a salary (rule j). */
  small?: boolean;
  /** The category misses its cost: its row offers to complete it. */
  pending?: boolean;
};

/**
 * «Añadir categoría», or a row's «Editar» (board 06): a side sheet with the category's name and its
 * whole rate. It closes once the Server Action saves; until then a failure is read in it with what
 * was typed kept.
 */
export function CategorySheet({
  action,
  netAnnualHours,
  category,
  onSaved,
  small = false,
  pending = false,
}: CategorySheetProps) {
  const t = useTranslations("Project.categories");
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {category ? (
          // I-06: a pending category is completed from its row, the others edited.
          <Button variant="outline" size="xs">
            {t.rich(pending ? "completeCost" : "edit", { name: category.name, hidden })}
          </Button>
        ) : (
          <Button variant="outline" size="sm">
            {t("form.add")}
          </Button>
        )}
      </SheetTrigger>
      <FormSheetContent closeLabel={t("form.close")}>
        <CategoryFormBody
          action={action}
          category={category}
          small={small}
          netAnnualHours={netAnnualHours}
          onSaved={(name) => {
            setOpen(false);
            onSaved?.(name);
          }}
        />
      </FormSheetContent>
    </Sheet>
  );
}

const TEXT = controlClassName();

type CategoryFormBodyProps = Omit<CategorySheetProps, "onSaved"> & {
  onSaved: (name: string) => void;
};

function CategoryFormBody({
  action,
  netAnnualHours,
  category,
  onSaved,
  small,
}: CategoryFormBodyProps) {
  const t = useTranslations("Project.categories.form");
  const locale = useLocale();
  const amounts = locale === "en" ? "en" : "es";
  const values = categoryFormValues(category ?? null, amounts);
  const [state, setState] = useState(INITIAL);
  const [pending, startTransition] = useTransition();
  const [period, setPeriod] = useState<(typeof SALARY_PERIODS)[number]>("year");
  // What the cost per hour comes from follows what is typed; the form itself sends its fields.
  const [typed, setTyped] = useState({
    salary: values.salary,
    payments: "14",
    socialSecurity: values.socialSecurity,
    otherCosts: values.otherCosts,
    manualCostPerHour: values.manualCostPerHour,
  });
  const type = (field: keyof typeof typed) => (value: string) =>
    setTyped((last) => ({ ...last, [field]: value }));
  const [byHand, setByHand] = useState(values.manualCostPerHour !== "");
  const periodId = `${useId()}-period`;
  const { errors } = state;

  function submit(event: FormEvent<HTMLFormElement>) {
    if (pending) return;
    // Not the form's `action`: React would reset the fields after it, losing what was typed.
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const next = await answered(action, () => FAILED)(state, data);
      setState(next);
      // An error is never left folded away.
      if (next.errors.manualCostPerHour) setByHand(true);
      if (next.saved !== null) onSaved(next.saved);
    });
  }

  const amountError = (error: string | undefined) =>
    error && t(error === "blank" ? "errors.blank" : "errors.amount");

  return (
    <FormPanel
      title={t(category ? "titleEdit" : "titleAdd")}
      description={t(category ? "descriptionEdit" : "descriptionAdd")}
      onSubmit={submit}
      footer={
        <>
          <SheetClose asChild>
            <Button type="button" variant="outline">
              {t("cancel")}
            </Button>
          </SheetClose>
          {/* Marked unavailable rather than disabled while it works, so it keeps the focus. */}
          <Button type="submit" aria-disabled={pending} className="aria-disabled:opacity-50">
            {t(pending ? "submitting" : "submit")}
          </Button>
        </>
      }
    >
      <input type="hidden" name="locale" value={locale} />
      {category && <input type="hidden" name="categoryId" value={category.id} />}
      <input type="hidden" name="salaryPeriod" value={period} />
      <Field label={t("name")} error={errors.name && t(`errors.${errors.name}`)}>
        {(control) => (
          <input
            {...control}
            name="name"
            defaultValue={values.name}
            required
            maxLength={MAX_CATEGORY_NAME}
            autoComplete="off"
            className={TEXT}
          />
        )}
      </Field>

      <div className="flex flex-col gap-1.5">
        <span id={periodId} className="text-body font-medium">
          {t("salaryPeriod")}
        </span>
        <Segmented
          aria-labelledby={periodId}
          value={period}
          onValueChange={(value) => {
            if (value !== "year" && value !== "month") return;
            setPeriod(value);
            // A new period starts the amount afresh: a year's salary is not a month's.
            setTyped((last) => ({
              ...last,
              salary: value === "year" ? values.salary : "",
              payments: "14",
            }));
          }}
        >
          {SALARY_PERIODS.map((value) => (
            <SegmentedItem key={value} value={value}>
              {t(`periods.${value}`)}
            </SegmentedItem>
          ))}
        </Segmented>
      </div>

      <div className={cn("grid gap-4", period === "month" && "@sm:grid-cols-[1fr_8rem]")}>
        <Field label={t(`salary.${period}`)} error={amountError(errors.salary)}>
          {(control) => (
            <AmountInput
              key={period}
              control={control}
              name="salary"
              defaultValue={period === "year" ? values.salary : ""}
              onType={type("salary")}
            />
          )}
        </Field>
        {period === "month" && (
          <Field label={t("payments")} error={errors.payments && t("errors.payments")}>
            {(control) => (
              <Select
                {...control}
                name="payments"
                value={typed.payments}
                onChange={(event) => type("payments")(event.target.value)}
              >
                {PAYMENTS.map((count) => (
                  <option key={count} value={count}>
                    {count}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
      </div>

      <Field
        label={t("socialSecurity")}
        error={
          errors.socialSecurity &&
          t(errors.socialSecurity === "blank" ? "errors.blank" : "errors.percent")
        }
      >
        {(control) => (
          <AmountInput
            control={control}
            name="socialSecurity"
            defaultValue={values.socialSecurity}
            onType={type("socialSecurity")}
            unit="%"
          />
        )}
      </Field>
      <Field
        label={t("otherCosts")}
        help={t("otherCostsHelp")}
        error={amountError(errors.otherCosts)}
      >
        {(control) => (
          <AmountInput
            control={control}
            name="otherCosts"
            defaultValue={values.otherCosts}
            onType={type("otherCosts")}
          />
        )}
      </Field>
      <details
        open={byHand}
        onToggle={(event) => setByHand(event.currentTarget.open)}
        className="text-body"
      >
        <summary className="w-fit cursor-pointer rounded-sm font-medium hover:underline pointer-coarse:py-3">
          {t("byHand")}
        </summary>
        <div className="pt-3">
          <Field
            label={t("manualCostPerHour")}
            help={t("manualCostPerHourHelp")}
            error={amountError(errors.manualCostPerHour)}
            optional
          >
            {(control) => (
              <AmountInput
                control={control}
                name="manualCostPerHour"
                defaultValue={values.manualCostPerHour}
                onType={type("manualCostPerHour")}
                unit="€/h"
              />
            )}
          </Field>
        </div>
      </details>
      <Field label={t("sellRate")} error={amountError(errors.sellRate)}>
        {(control) => (
          <AmountInput
            control={control}
            name="sellRate"
            defaultValue={values.sellRate}
            unit="€/h"
          />
        )}
      </Field>

      <CostPerHour
        typed={{ ...typed, salaryPeriod: period }}
        locale={amounts}
        netAnnualHours={netAnnualHours}
      />
      {small && (
        <Alert tone="warn">
          <p>{t("small")}</p>
        </Alert>
      )}

      {state.error && (
        <p role="alert" className="text-small text-status-bad-text">
          {t(`errors.${state.error}`)}
        </p>
      )}
    </FormPanel>
  );
}

type CostPerHourProps = { typed: TypedCost; locale: "es" | "en"; netAnnualHours: number };

/** The cost per hour the form is about to save, worked out as one types. */
function CostPerHour({ typed, locale, netAnnualHours }: CostPerHourProps) {
  const t = useTranslations("Project.categories.form");
  const { hours, rate } = useSummaryFormat();
  const cost = previewCostPerHour(typed, locale, netAnnualHours);
  return (
    <dl className="flex items-baseline justify-between gap-4 rounded-lg bg-subtle px-4 py-3">
      <dt className="flex min-w-0 flex-col text-small text-muted-foreground">
        <span>{t("costPerHour")}</span>
        <span>
          {cost?.manual ? t("typedByHand") : t("netHours", { hours: hours(netAnnualHours) })}
        </span>
      </dt>
      <dd className="text-title font-semibold whitespace-nowrap tabular-nums">
        {cost ? (
          rate(cost.cents)
        ) : (
          <>
            <span aria-hidden>—</span>
            <span className="sr-only">{t("noCost")}</span>
          </>
        )}
      </dd>
    </dl>
  );
}

type AmountInputProps = {
  control: FieldControlProps;
  name: string;
  defaultValue: string;
  /** Told what is typed, where something follows it. */
  onType?: (value: string) => void;
  unit?: string;
};

/**
 * An amount typed in the page's locale. The units are symbols read the same in Spanish and
 * English.
 */
function AmountInput({ control, onType, unit = "€", ...input }: AmountInputProps) {
  return (
    <UnitInput
      {...control}
      {...input}
      unit={unit}
      onChange={(event) => onType?.(event.target.value)}
    />
  );
}
