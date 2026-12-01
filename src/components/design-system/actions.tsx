"use client";

import { cn } from "@/lib/utils";
import { CheckIcon as TickIcon, CopyIcon, UserIcon, UserRoundSearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId, useState } from "react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox, Radio } from "@/components/ui/choice";
import { Dialog, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { Field, controlClassName } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-layout";
import { OptionCard } from "@/components/ui/option-card";
import { Select } from "@/components/ui/select";
import { UnitInput } from "@/components/ui/unit-input";
import { PersonSheet } from "@/components/people/person-sheet";
import { CategorySheet } from "@/components/projects/category-sheet";
import { NewProjectSheet } from "@/components/projects/new-project-sheet";
import { Doc } from "./doc";
import { useFigures } from "./figures";

const useSay = () => useTranslations("DesignSystem.samples.actions");
type Say = ReturnType<typeof useSay>;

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

const peopleOf = (t: Say) =>
  [
    ["Marc Oliva", "Senior Developer", 80],
    ["Inés Prado", "Senior Developer", 20],
    [t("openRole"), "Senior Developer", null],
  ] as const;

export function Member() {
  const t = useSay();
  const f = useFigures();
  const [at, setAt] = useState(0);
  const [share, setShare] = useState("50");
  const who = peopleOf(t)[at]?.[0] ?? "";
  const busy = peopleOf(t)[at]?.[2] ?? null;
  const total = busy === null ? null : busy + (Number(share) || 0);
  const form = (
    <>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-body font-medium">{t("personOrOpenRole")}</legend>
        {peopleOf(t).map(([name, category, load], index) => {
          const Icon = load === null ? UserRoundSearchIcon : UserIcon;
          return (
            <label
              key={name}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3",
                at === index ? "border-brand-solid" : "hover:bg-subtle",
              )}
            >
              <Radio name="who" checked={at === index} onChange={() => setAt(index)} />
              <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold">{name}</span>
                <span className="text-small text-muted-foreground">{category}</span>
              </span>
              <span className="text-small text-muted-foreground tabular-nums">
                {load === null ? t("noPerson") : t("today", { percent: f.percent(load) })}
              </span>
            </label>
          );
        })}
      </fieldset>
      <div className="grid gap-4 @sm:grid-cols-2">
        <Text label={t("allocation")} unit="%" value={share} onChange={setShare} />
        <Field label={t("reportsTo")}>
          {(control) => (
            <Select {...control}>
              <option>Project manager</option>
              <option>{t("nobody")}</option>
            </Select>
          )}
        </Field>
      </div>
      {total !== null && total > 100 && (
        <Alert tone="warn">
          <AlertTitle>{t("overAllocation")}</AlertTitle>
          <p>{t("wouldBeAtYouCan", { who, percent: f.percent(total) })}</p>
        </Alert>
      )}
    </>
  );
  return (
    <Doc id="team-member">
      <Row>
        {(
          [
            [t("addToTheTeam"), t("addToTheTeam"), t("add")],
            [t("edit"), t("editTechLead"), t("saveChanges")],
          ] as const
        ).map(([open, title, submit]) => (
          <Dialog key={open}>
            <DialogTrigger asChild>
              <Button variant="outline">{open}</Button>
            </DialogTrigger>
            <FormDialog
              title={title}
              closeLabel={t("close")}
              footer={
                <>
                  <DialogClose asChild>
                    <Button variant="outline">{t("cancel")}</Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button>{submit}</Button>
                  </DialogClose>
                </>
              }
            >
              {form}
            </FormDialog>
          </Dialog>
        ))}
      </Row>
    </Doc>
  );
}

export function Compare() {
  const t = useSay();
  const [marked, setMarked] = useState<readonly string[]>(["Plan A"]);
  const plans = ["Plan A", "Plan B", "Plan C", "Plan D"];
  const full = marked.length === 3;
  return (
    <Doc id="compare-selection">
      <div className="max-w-form overflow-hidden rounded-lg border">
        <ul className="divide-y">
          {plans.map((plan) => {
            const on = marked.includes(plan);
            return (
              <li key={plan}>
                <label
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 text-body font-semibold",
                    full && !on ? "text-muted-foreground" : "cursor-pointer hover:bg-subtle",
                  )}
                >
                  <Checkbox
                    checked={on}
                    disabled={full && !on}
                    onChange={() =>
                      setMarked(on ? marked.filter((name) => name !== plan) : [...marked, plan])
                    }
                  />
                  {plan}
                </label>
              </li>
            );
          })}
        </ul>
        {marked.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t bg-subtle px-4 py-3">
            <p role="status" className="min-w-40 flex-1 text-small">
              {marked.length === 1
                ? t("oneMarkedMarkAnotherOne")
                : full
                  ? t("markedTheMaximum", { count: marked.length })
                  : t("marked", { count: marked.length })}
            </p>
            <Button size="sm" variant="ghost" onClick={() => setMarked([])}>
              {t("unmark")}
            </Button>
            <Button size="sm" variant="outline" disabled={marked.length < 2}>
              {t("compare")}
            </Button>
          </div>
        )}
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
