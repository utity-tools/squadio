"use client";

import { CheckIcon as TickIcon, CopyIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { Field, controlClassName } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-layout";
import { OptionCard } from "@/components/ui/option-card";
import { UnitInput } from "@/components/ui/unit-input";
import { PersonSheet } from "@/components/people/person-sheet";
import { CategorySheet } from "@/components/projects/category-sheet";
import { CompareForm, CompareSelection, CompareTick } from "@/components/projects/compare-form";
import { NewProjectSheet } from "@/components/projects/new-project-sheet";
import { Doc } from "./doc";

const useSay = () => useTranslations("DesignSystem.samples.actions");

const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2">{children}</div>
);

// ---------------------------------------------------------------- actions

type TextProps = {
  label: string;
  value?: string;
  unit?: string;
  help?: string;
  optional?: boolean;
  type?: string;
  onChange?: (value: string) => void;
};

/** A text or a figure; a figure carries its unit inside, at the end. */
function Text({ label, value = "", unit, help, optional, type, onChange }: TextProps) {
  return (
    <Field label={label} help={help} optional={optional}>
      {(control) =>
        unit ? (
          <UnitInput
            {...control}
            unit={unit}
            defaultValue={value}
            onChange={(event) => onChange?.(event.target.value)}
          />
        ) : (
          <input
            {...control}
            type={type}
            defaultValue={value}
            onChange={(event) => onChange?.(event.target.value)}
            className={controlClassName()}
          />
        )
      }
    </Field>
  );
}

/** Two or three options with a line each: the whole card is the label. */
function Options({
  legend,
  options,
}: {
  legend: string;
  options: readonly (readonly [name: string, hint: string])[];
}) {
  const [at, setAt] = useState(0);
  const group = useId();
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-body font-medium">{legend}</legend>
      <div className="grid gap-2 @sm:grid-cols-2">
        {options.map(([name, hint], index) => (
          <OptionCard
            key={name}
            name={group}
            label={name}
            hint={hint}
            checked={at === index}
            onChange={() => setAt(index)}
          />
        ))}
      </div>
    </fieldset>
  );
}

export function Project() {
  return (
    <Doc id="project-form">
      <div>
        <NewProjectSheet
          action={async () => ({ saved: true, error: null, errors: {} })}
          trigger="new"
          quiet
        />
      </div>
    </Doc>
  );
}

/** docs/domain.md: Config's, by default. */
const NET_ANNUAL_HOURS = 1550;

/** The app's own form, empty and with a category two people share. */
export function Category() {
  const form = {
    netAnnualHours: NET_ANNUAL_HOURS,
    action: async (_: unknown, data: FormData) => ({
      saved: String(data.get("name")),
      error: null,
      errors: {},
    }),
  };
  return (
    <Doc id="category-form">
      <Row>
        <CategorySheet {...form} />
        <CategorySheet
          {...form}
          small
          category={{
            id: "senior",
            name: "Senior Developer",
            rate: {
              grossAnnualSalaryCents: 4_200_000,
              socialSecurityBasisPoints: 3200,
              otherYearlyCostsCents: 250_000,
              manualCostPerHourCents: null,
              sellRateCents: 7500,
            },
          }}
        />
      </Row>
    </Doc>
  );
}

/** Synthetic, as every sample's data. */
const CATEGORIES = [
  { id: "senior", name: "Senior Developer" },
  { id: "junior", name: "Junior Developer" },
];

export function Person() {
  return (
    <Doc id="person-form">
      <div>
        <PersonSheet
          action={async (_, form) => ({ saved: String(form.get("name")), error: null, errors: {} })}
          categories={CATEGORIES}
          rates={null}
          defaultWeeklyHours={40}
        />
      </div>
    </Doc>
  );
}

export function Compare() {
  return (
    <Doc id="compare-selection">
      {/* The app's own: in the site, comparing leads nowhere. */}
      <div
        className="flex max-w-form flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <CompareSelection>
          <ul role="list" className="divide-y overflow-hidden rounded-lg border">
            {["Plan A", "Plan B", "Plan C", "Plan D"].map((plan) => (
              <li key={plan}>
                <CompareTick id={plan} name={plan} className="px-4 py-3 text-body font-semibold">
                  <span aria-hidden>{plan}</span>
                </CompareTick>
              </li>
            ))}
          </ul>
          <CompareForm action="#compare-selection" />
        </CompareSelection>
      </div>
    </Doc>
  );
}

export function Invite() {
  const t = useSay();
  const [made, setMade] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <Doc id="invite">
      <div>
        <Dialog
          onOpenChange={(open) => {
            if (open) return;
            setMade(false);
            setCopied(false);
          }}
        >
          <DialogTrigger asChild>
            <Button variant="outline">{t("invite")}</Button>
          </DialogTrigger>
          <FormDialog
            title={made ? t("sendThisLink") : t("inviteSomeone")}
            description={made ? t("squadioSendsNoEmailsCopy") : t("weCreateALinkThat")}
            closeLabel={t("close")}
            footer={
              made ? (
                <DialogClose asChild>
                  <Button variant="outline">{t("done")}</Button>
                </DialogClose>
              ) : (
                <>
                  <DialogClose asChild>
                    <Button variant="outline">{t("cancel")}</Button>
                  </DialogClose>
                  <Button onClick={() => setMade(true)}>{t("createTheInvitation")}</Button>
                </>
              )
            }
          >
            {made ? (
              <div className="flex flex-col gap-3">
                <p className="rounded-lg bg-subtle px-4 py-3 font-mono text-caption break-all">
                  {t("squadioExampleInvitationsExample")}
                </p>
                <Button className="self-start" onClick={() => setCopied(true)}>
                  {copied ? <TickIcon aria-hidden /> : <CopyIcon aria-hidden />}
                  {copied ? t("linkCopied") : t("copyTheLink")}
                </Button>
              </div>
            ) : (
              <>
                <Text label={t("email")} type="email" value="pau@ejemplo.test" />
                <Options
                  legend={t("role")}
                  options={[
                    [t("member"), t("seesTheMoneyAndEdits")],
                    [t("viewer"), t("readsOnlyNoMoney")],
                  ]}
                />
              </>
            )}
          </FormDialog>
        </Dialog>
      </div>
    </Doc>
  );
}
