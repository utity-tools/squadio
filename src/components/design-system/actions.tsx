"use client";

import { parseEuros } from "@/lib/money/euros";
import { parsePercent } from "@/lib/money/percent";
import { toEngineRate } from "@/lib/rates/engine-rate";
import { cn } from "@/lib/utils";
import { CheckIcon as TickIcon, CopyIcon, UserIcon, UserRoundSearchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useId, useState } from "react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { Field, controlClassName } from "@/components/ui/field";
import { Sheet, SheetClose, SheetTrigger } from "@/components/ui/sheet";
import { Doc } from "./doc";
import { useFigures } from "./figures";
import { FormDialog, FormSheet } from "./upcoming-patterns";

const useSay = () => useTranslations("DesignSystem.samples.actions");
type Say = ReturnType<typeof useSay>;

const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2">{children}</div>
);

// ---------------------------------------------------------------- actions

function Panel({
  open,
  title,
  description,
  submit,
  children,
}: {
  open: string;
  title: string;
  description: string;
  submit: string;
  children: ReactNode;
}) {
  const t = useSay();
  return (
    <div>
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline">{open}</Button>
        </SheetTrigger>
        <FormSheet
          title={title}
          description={description}
          closeLabel={t("close")}
          footer={
            <>
              <SheetClose asChild>
                <Button variant="outline">{t("cancel")}</Button>
              </SheetClose>
              <SheetClose asChild>
                <Button>{submit}</Button>
              </SheetClose>
            </>
          }
        >
          {children}
        </FormSheet>
      </Sheet>
    </div>
  );
}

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
      {(control) => (
        <span className="relative">
          <input
            {...control}
            type={type}
            defaultValue={value}
            onChange={(event) => onChange?.(event.target.value)}
            inputMode={unit ? "decimal" : undefined}
            className={cn(controlClassName({ numeric: Boolean(unit) }), unit && "pe-16")}
          />
          {unit && (
            <span className="pointer-events-none absolute inset-y-px end-px flex w-14 items-center justify-center rounded-e-md border-s border-input bg-subtle text-small text-muted-foreground">
              {unit}
            </span>
          )}
        </span>
      )}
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
          <label
            key={name}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3",
              at === index ? "border-brand-solid" : "hover:bg-subtle",
            )}
          >
            <input
              type="radio"
              name={group}
              checked={at === index}
              onChange={() => setAt(index)}
              className="mt-1"
            />
            <span>
              <span className="block text-body font-semibold">{name}</span>
              <span className="text-small text-muted-foreground">{hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** What the form is about to give, worked out as one types. It stays at the form's end. */
function Outcome({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 rounded-lg bg-subtle px-4 py-3">
      <span className="text-small text-muted-foreground">
        {label}
        {note && <span className="block">{note}</span>}
      </span>
      <span className="text-title font-semibold whitespace-nowrap tabular-nums">{value}</span>
    </div>
  );
}

export function Project() {
  const t = useSay();
  return (
    <Doc id="project-form">
      <Panel
        open={t("newProject")}
        title={t("newProject")}
        description={t("aClientsAssignmentAndHow")}
        submit={t("createProject")}
      >
        <Text label={t("name")} />
        <Text label={t("client")} />
        <Options
          legend={t("pricingModel")}
          options={[
            [t("fixedPrice"), t("oneTotalAmount")],
            [t("timeAndMaterials"), t("byTheHour")],
          ]}
        />
        <Text label={t("price")} unit="€" optional help={t("withoutAPriceRevenueAnd")} />
        <div className="grid gap-4 @sm:grid-cols-2">
          <Text label={t("home")} type="date" optional />
          <Text label={t("end")} type="date" optional />
        </div>
        <Text label={t("description")} optional help={t("forWhoeverReadsTheProposal")} />
      </Panel>
    </Doc>
  );
}

/** docs/domain.md: Config's, by default. */
const NET_ANNUAL_HOURS = 1550;

export function Category() {
  const t = useSay();
  const f = useFigures();
  const locale = useLocale();
  const [salary, setSalary] = useState("42000");
  const [social, setSocial] = useState("32");
  const [other, setOther] = useState("2500");
  // The app's own function, with the sample's figures: what is typed wrong counts as nothing.
  const { cost } = toEngineRate({
    categoryId: "sample",
    grossAnnualSalaryCents: parseEuros(salary, locale) ?? 0,
    socialSecurityBasisPoints: parsePercent(social, locale) ?? 0,
    otherYearlyCostsCents: parseEuros(other, locale) ?? 0,
    manualCostPerHourCents: null,
    sellRateCents: 0,
  });
  const yearly = cost.kind === "annual" ? cost.fullyLoadedCents / 100 : 0;
  return (
    <Doc id="category-form">
      <Panel
        open={t("newCategory")}
        title={t("newCategory")}
        description={t("itServesEveryProjectOf")}
        submit={t("saveCategory")}
      >
        <Text label={t("name")} value="Senior Developer" />
        <Text label={t("grossAnnualSalary")} unit="€" value={salary} onChange={setSalary} />
        <div className="grid gap-4 @sm:grid-cols-2">
          <Text label={t("socialSecurity")} unit="%" value={social} onChange={setSocial} />
          <Text label={t("otherCosts")} unit={t("year")} value={other} onChange={setOther} />
        </div>
        <details className="text-small">
          <summary className="w-fit cursor-pointer rounded-sm font-medium">
            {t("enterTheCostPerHour")}
          </summary>
          <div className="pt-3">
            <Text label={t("costPerHour")} unit="€/h" help={t("itReplacesTheOneWorked")} />
          </div>
        </details>
        <Text label={t("sellRate")} unit="€/h" optional />
        <Outcome
          label={t("costPerHour")}
          note={t("with1550NetHours")}
          value={f.rate(yearly / NET_ANNUAL_HOURS)}
        />
        <Alert tone="warn">
          <AlertTitle>{t("smallCategory")}</AlertTitle>
          <p>{t("twoPeopleShareItIts")}</p>
        </Alert>
      </Panel>
    </Doc>
  );
}

export function Person() {
  const t = useSay();
  return (
    <Doc id="person-form">
      <div>
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline">{t("addPerson")}</Button>
          </SheetTrigger>
          <FormSheet
            title={t("addPerson")}
            description={t("onlyWhatBuildingTeamsNeeds")}
            closeLabel={t("close")}
            footer={
              <>
                <label className="flex flex-1 items-center gap-2 text-small">
                  <input type="checkbox" />
                  {t("addAnotherOneNext")}
                </label>
                <SheetClose asChild>
                  <Button variant="outline">{t("cancel")}</Button>
                </SheetClose>
                <SheetClose asChild>
                  <Button>{t("save")}</Button>
                </SheetClose>
              </>
            }
          >
            <Text label={t("name")} />
            <Field label={t("category")}>
              {(control) => (
                <select {...control} className={controlClassName()}>
                  <option>{t("chooseACategory")}</option>
                  <option>Senior Developer</option>
                </select>
              )}
            </Field>
            <Text label={t("weeklyHours")} unit={t("hWeek")} value="40" />
            <Text label={t("area")} optional />
          </FormSheet>
        </Sheet>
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
              <input type="radio" name="who" checked={at === index} onChange={() => setAt(index)} />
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
            <select {...control} className={controlClassName()}>
              <option>Project manager</option>
              <option>{t("nobody")}</option>
            </select>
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
                  <input
                    type="checkbox"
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
