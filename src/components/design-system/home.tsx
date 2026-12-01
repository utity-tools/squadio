"use client";

import { cn } from "@/lib/utils";
import {
  CheckIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  CopyIcon,
  FolderIcon,
  GitBranchIcon,
  PlusIcon,
  UploadIcon,
  UserIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DecisionBox } from "@/components/ui/decision-box";
import { Chip } from "@/components/ui/chip";
import { Checkbox } from "@/components/ui/choice";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Doc } from "./doc";
import { type Figures, useFigures } from "./figures";

const useSay = () => useTranslations("DesignSystem.samples.home");
type Say = ReturnType<typeof useSay>;

/** A card's head: always as high, its title at the start and its action at the end. */
function Card({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card">
      <div className="flex min-h-14 items-center justify-between gap-4 border-b px-4">
        <p className="font-heading text-heading font-semibold">{title}</p>
        {action}
      </div>
      {children}
    </div>
  );
}

function Share({ name, percent }: { name: string; percent: number }) {
  const f = useFigures();
  return (
    <li className="flex flex-col gap-1.5 px-4 py-3">
      <span className="flex justify-between gap-3 text-small">
        <span className="truncate">{name}</span>
        <span className={cn("font-semibold tabular-nums", percent > 100 && "text-brand-text")}>
          {f.percent(percent)}
        </span>
      </span>
      <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
        <span
          className={cn(
            "block h-full rounded-full",
            percent > 100 ? "bg-brand-solid" : "bg-brand/45",
          )}
          style={{ width: `${Math.min(percent, 100)}%` }}
        />
      </span>
    </li>
  );
}

function ProjectRow({
  name,
  client,
  plan,
  chip,
  amount,
  status,
}: {
  name: string;
  client: string;
  plan: string;
  chip: ReactNode;
  amount: string;
  status: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[1rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-subtle @2xl:grid-cols-[1rem_minmax(0,1fr)_12rem_11rem]">
      <FolderIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <a href="#list-rows" className="w-fit text-body font-semibold hover:underline">
          {name}
        </a>
        <span className="text-small text-muted-foreground">{client}</span>
      </div>
      <span className="col-start-2 flex items-center gap-2 text-small @2xl:col-start-auto">
        <span className="truncate">{plan}</span>
        {chip}
      </span>
      <span className="col-start-2 flex items-center gap-2 @2xl:col-start-auto @2xl:flex-col @2xl:items-end @2xl:gap-0.5">
        <span className="text-body font-semibold whitespace-nowrap tabular-nums">{amount}</span>
        {status}
      </span>
    </li>
  );
}

const projectsOf = (t: Say, f: Figures) => (
  <ul className="@container divide-y">
    <ProjectRow
      name={t("customerPortal")}
      client={t("clientNorthFixedPrice")}
      plan="Plan A"
      chip={<Chip tone="chosen">{t("chosen")}</Chip>}
      amount={f.margin(38000, 31.7)}
      status={<Chip tone="ok">{t("onTarget")}</Chip>}
    />
    <ProjectRow
      name={t("cloudMigration")}
      client={t("clientSouthTimeAndMaterials")}
      plan={t("twoScenarios")}
      chip={<Chip tone="draft">{t("noneChosen")}</Chip>}
      amount={f.euros(54000)}
      status={<Chip tone="warn">{t("tight")}</Chip>}
    />
    <ProjectRow
      name={t("bookingApp")}
      client={t("clientEastFixedPrice")}
      plan="Plan A"
      chip={<Chip tone="draft">{t("draft")}</Chip>}
      amount={t("pending")}
      status={<Chip tone="pending">{t("aCostIsMissing")}</Chip>}
    />
  </ul>
);

export function Cards() {
  const t = useSay();
  const f = useFigures();
  return (
    <Doc id="cards">
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card
          title={t("projects")}
          action={
            <Button size="sm" variant="ghost">
              {t("seeAllProjects")}
            </Button>
          }
        >
          {projectsOf(t, f)}
        </Card>
        <Card title={t("loadToday")}>
          <ul className="divide-y">
            <Share name="Senior Developer" percent={84} />
            <Share name="Frontend Developer" percent={112} />
            <Share name="Junior Developer" percent={40} />
          </ul>
        </Card>
      </div>
    </Doc>
  );
}

const stepsOf = (t: Say) =>
  [
    [t("createYourOrganization"), t("done"), null],
    [t("addCategoriesAndCosts"), t("threeCategories"), null],
    [t("addThePeople"), t("fromASpreadsheetOrBy"), t("import")],
    [t("createAProject"), t("aClientsAssignment"), t("newProject")],
    [t("chooseAScenario"), t("theTeamYouCommitTo"), null],
  ] as const;

export function Steps() {
  const t = useSay();
  return (
    <Doc id="first-steps">
      <div className="max-w-form">
        <Card
          title={t("firstSteps")}
          action={<span className="text-small text-muted-foreground">{t("twoOf5")}</span>}
        >
          <ol className="divide-y">
            {stepsOf(t).map(([name, detail, action], index) => {
              const done = index < 2;
              const now = index === 2;
              return (
                <li
                  key={name}
                  className={cn("flex min-h-16 items-center gap-4 px-4 py-2", now && "bg-subtle")}
                >
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full border text-caption font-semibold tabular-nums",
                      done && "border-transparent tint-ok text-status-ok-text",
                      now && "border-brand-solid text-brand-text",
                    )}
                  >
                    {done ? (
                      <CheckIcon role="img" aria-label={t("done")} className="size-4" />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={cn("text-body", now ? "font-semibold" : "font-medium")}>
                      {name}
                    </span>
                    <span className="text-small text-muted-foreground">{detail}</span>
                  </span>
                  {action && now && <Button size="sm">{action}</Button>}
                </li>
              );
            })}
          </ol>
        </Card>
      </div>
    </Doc>
  );
}

export function Rows() {
  const t = useSay();
  const f = useFigures();
  return (
    <Doc id="list-rows">
      <Card title={t("projects")}>{projectsOf(t, f)}</Card>
      <Card
        title={t("people")}
        action={
          <Button size="sm" variant="outline">
            {t("addPerson")}
          </Button>
        }
      >
        <ul className="@container divide-y">
          {(
            [
              ["Marc Oliva", t("seniorDeveloperPlatform40H"), 80, null],
              ["Inés Prado", t("frontendDeveloper30H"), 120, null],
              ["Pau Vidal", t("juniorDeveloper40H"), 0, t("inactive")],
            ] as const
          ).map(([name, detail, percent, state]) => (
            <li
              key={name}
              className="grid grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-subtle @2xl:grid-cols-[1rem_minmax(0,1fr)_7rem_auto]"
            >
              <UserIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-body font-semibold">{name}</span>
                  {state && <Chip tone="muted">{state}</Chip>}
                </span>
                <span className="text-small text-muted-foreground">{detail}</span>
              </div>

              <span className="flex flex-col gap-1.5 @max-2xl:order-2 @max-2xl:col-span-2 @max-2xl:col-start-2">
                <span
                  className={cn(
                    "text-end text-small font-semibold tabular-nums",
                    percent > 100 && "text-brand-text",
                  )}
                >
                  {f.percent(percent)}
                </span>
                <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <span
                    className={cn("block h-full", percent > 100 ? "bg-brand-solid" : "bg-brand/45")}
                    style={{ width: `${Math.min(percent, 100)}%` }}
                  />
                </span>
              </span>
              <Button
                size="sm"
                variant="outline"
                className="@max-2xl:col-start-3 @max-2xl:row-start-1"
              >
                {t("edit")}
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    </Doc>
  );
}

function ScenarioRow({
  name,
  chip,
  detail,
  amount,
  status,
  main = false,
}: {
  name: string;
  chip: ReactNode;
  detail: string;
  amount: string;
  status: ReactNode;
  main?: boolean;
}) {
  const t = useSay();
  return (
    <div
      className={cn("@container rounded-lg border bg-card px-4 py-3", main && "border-brand-solid")}
    >
      <div className="grid grid-cols-[1rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 @xl:grid-cols-[1rem_minmax(0,1fr)_11rem_auto]">
        <Checkbox aria-label={t("compare", { name })} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-2">
            <a href="#scenario-rows" className="text-body font-semibold hover:underline">
              {name}
            </a>
            {chip}
          </span>
          <span className="text-small text-muted-foreground">{detail}</span>
        </div>
        <span className="col-start-2 flex items-center gap-2 @xl:col-start-auto @xl:flex-col @xl:items-end @xl:gap-0.5">
          <span className="text-body font-semibold whitespace-nowrap tabular-nums">{amount}</span>
          {status}
        </span>
        <span className="col-start-2 flex gap-1 @xl:col-start-auto">
          <Button size="icon-sm" variant="ghost" aria-label={t("duplicate", { name })}>
            <CopyIcon />
          </Button>
          <Button size="sm" variant="outline">
            {t("open")}
          </Button>
        </span>
      </div>
    </div>
  );
}

export function Scenarios() {
  const t = useSay();
  const f = useFigures();
  return (
    <Doc id="scenario-rows">
      <div className="flex flex-col gap-3">
        <ScenarioRow
          main
          name="Plan A"
          chip={<Chip tone="chosen">{t("chosenRev2")}</Chip>}
          detail={t("fourPeople1860H")}
          amount={f.margin(38000, 31.7)}
          status={<Chip tone="ok">{t("onTarget")}</Chip>}
        />
        <div className="relative ps-10">
          <span
            aria-hidden
            className="absolute start-5 -top-3 h-[calc(50%+0.75rem)] w-5 rounded-es-lg border-s border-b"
          />
          <ScenarioRow
            name={t("planAAlternative")}
            chip={<Chip tone="alternative">{t("alternative")}</Chip>}
            detail={t("fourPeople1837H")}
            amount={f.margin(39200, 32.7)}
            status={<Chip tone="ok">{t("onTarget")}</Chip>}
          />
        </div>
        <ScenarioRow
          name="Plan B"
          chip={<Chip tone="draft">{t("draft")}</Chip>}
          detail={t("fivePeople2065H")}
          amount={f.margin(29400, 24.5)}
          status={<Chip tone="warn">{t("tight")}</Chip>}
        />
        <Button variant="outline" className="self-start">
          <PlusIcon aria-hidden />
          {t("newScenario")}
        </Button>
      </div>
    </Doc>
  );
}

export function Costs() {
  const t = useSay();
  const f = useFigures();
  return (
    <Doc id="categories">
      <details open className="group rounded-xl border bg-card">
        <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 [&::-webkit-details-marker]:hidden">
          <ChevronRightIcon
            aria-hidden
            className="size-4 transition-transform group-open:rotate-90"
          />
          <span className="font-heading text-heading font-semibold">{t("categoriesAndCosts")}</span>
          <span className="flex-1 text-small text-muted-foreground">{t("threeCategories")}</span>
          <Chip tone="pending">{t("onePending")}</Chip>
          <Chip tone="warn">{t("oneSmall")}</Chip>
        </summary>
        <div className="flex flex-col gap-4 border-t p-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <tr>
                  <TableHead>{t("category")}</TableHead>
                  <TableHead numeric>{t("fullCost")}</TableHead>
                  <TableHead numeric>{t("costHour")}</TableHead>
                  <TableHead numeric>{t("sellHour")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {(
                  [
                    ["Senior Developer", f.euros(57940), f.cents(37.38), f.cents(80)],
                    ["Frontend Developer", f.euros(48100), f.cents(31.03), f.cents(65)],
                  ] as const
                ).map(([name, ...values]) => (
                  <TableRow key={name}>
                    <TableCell>{name}</TableCell>
                    {values.map((value) => (
                      <TableCell key={value} numeric>
                        {value}
                      </TableCell>
                    ))}
                    <TableCell className="text-end">
                      <Button size="xs" variant="outline">
                        {t("edit")}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell>Junior Developer</TableCell>
                  <TableCell colSpan={3} className="text-status-warn-text">
                    {t("itsCostIsMissing")}
                  </TableCell>
                  <TableCell className="text-end">
                    <Button size="xs" variant="outline">
                      {t("complete")}
                    </Button>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline">
              {t("addCategory")}
            </Button>
            <Button size="sm" variant="ghost">
              <UploadIcon aria-hidden />
              {t("import")}
            </Button>
          </div>
        </div>
      </details>
    </Doc>
  );
}

export function Activity() {
  const t = useSay();
  const events = [
    [
      CircleCheckIcon,
      "bg-brand-solid text-brand-solid-foreground",
      t("lucAChosePlanA"),
      t("n27Nov0930"),
    ],
    [
      GitBranchIcon,
      "bg-alt text-alt-foreground",
      t("marcProposedPlanAAlternative"),
      t("n26Nov1645"),
    ],
    [
      PlusIcon,
      "bg-background text-muted-foreground ring-1 ring-border",
      t("inSSavedRevision1"),
      t("n25Nov1210"),
    ],
  ] as const;
  return (
    <Doc id="activity">
      <div className="max-w-standalone">
        <Card title={t("activity")}>
          <ol role="list" className="flex flex-col p-4">
            {events.map(([Icon, dot, what, when], index) => (
              <li key={what} className="relative flex gap-3 pb-4 last:pb-0">
                {index < events.length - 1 && (
                  <span aria-hidden className="absolute start-3.5 top-7 bottom-0 w-px bg-border" />
                )}
                <span
                  aria-hidden
                  className={cn("grid size-7 shrink-0 place-items-center rounded-full", dot)}
                >
                  <Icon className="size-4" />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-body">{what}</span>
                  <span className="text-caption text-muted-foreground">{when}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </Doc>
  );
}

export function Origin() {
  const t = useSay();
  return (
    <Doc id="origin">
      <div className="grid gap-4 xl:grid-cols-2">
        <DecisionBox
          tone="alternative"
          title={t("alternativeToReview")}
          detail={t("marcProposedItFromPlan")}
          actions={
            <>
              <Button size="sm" variant="outline">
                {t("compare2")}
              </Button>
              <Button size="sm">{t("chooseScenario")}</Button>
            </>
          }
        />
        <DecisionBox
          tone="draft"
          title={t("revision1ReadOnly")}
          detail={t("lucASavedItOn")}
          actions={
            <>
              <Button size="sm" variant="outline">
                {t("seeRevision2")}
              </Button>
              <Button size="sm">{t("chooseThisRevision")}</Button>
            </>
          }
        />
        <DecisionBox
          tone="chosen"
          title={t("revision2TheChosenOne")}
          detail={t("itIsCustomerPortalsCommitment")}
          actions={
            <Button size="sm" variant="outline">
              {t("proposeAlternative")}
            </Button>
          }
        />
        <DecisionBox
          tone="draft"
          title={t("revisionWithoutATeam")}
          detail={t("itWasSavedEmptyIt")}
          actions={
            <Button size="sm" variant="outline">
              {t("openTheScenario")}
            </Button>
          }
        />
      </div>
    </Doc>
  );
}
