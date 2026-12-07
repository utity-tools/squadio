"use client";

import { cn } from "@/lib/utils";
import {
  ChevronRightIcon,
  CopyIcon,
  EllipsisIcon,
  GripVerticalIcon,
  LockIcon,
  NetworkIcon,
  Redo2Icon,
  Rows3Icon,
  ScanIcon,
  SearchIcon,
  TriangleAlertIcon,
  Undo2Icon,
  UserIcon,
  UserRoundSearchIcon,
  ZoomInIcon,
  ZoomOutIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { DecisionBox } from "@/components/ui/decision-box";
import { Chip } from "@/components/ui/chip";
import { controlClassName } from "@/components/ui/field";
import { InfoTip } from "@/components/ui/info-tip";
import { LineTabs } from "@/components/ui/line-tabs";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import {
  TREE_CARD_SIZE,
  type TreeCardLook,
  TreeCardRows,
  treeCardClassName,
  useTreeCardText,
} from "@/components/team-tree/tree-card";
import type { AssignmentCard } from "@/lib/team-tree/cards";
import { Doc, Sample } from "./doc";
import { type Figures, useFigures } from "./figures";

const useSay = () => useTranslations("DesignSystem.samples.editor");
type Say = ReturnType<typeof useSay>;

const savesOf = (t: Say) =>
  ({
    saved: [t("saved"), null, "text-muted-foreground"],
    saving: [t("saving"), null, "text-muted-foreground"],
    failed: [t("itCouldNotBeSaved"), t("retry"), "text-status-bad-text"],
  }) as const;

export function Bar() {
  const t = useSay();
  const [state, setState] = useState<keyof ReturnType<typeof savesOf>>("saved");
  const [text, retry, tone] = savesOf(t)[state];
  return (
    <Doc id="editor-bar">
      <Segmented
        aria-label={t("saved")}
        value={state}
        onValueChange={(value) => {
          if (value === "saved" || value === "saving" || value === "failed") setState(value);
        }}
      >
        <SegmentedItem value="saved">{t("saved")}</SegmentedItem>
        <SegmentedItem value="saving">{t("saving2")}</SegmentedItem>
        <SegmentedItem value="failed">{t("failure")}</SegmentedItem>
      </Segmented>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-card px-4 py-2">
        <span className="flex items-center gap-2">
          <span className="text-heading font-semibold">Plan A</span>
          <Chip tone="draft">{t("draft")}</Chip>
        </span>
        <span role="status" className={cn("flex flex-1 items-center gap-2 text-small", tone)}>
          {state === "failed" && <TriangleAlertIcon aria-hidden className="size-4" />}
          {text}
          {retry && (
            <Button size="xs" variant="outline">
              {retry}
            </Button>
          )}
        </span>
        <span className="flex items-center gap-1">
          <Button size="icon-sm" variant="ghost" aria-label={t("undo")}>
            <Undo2Icon />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label={t("redo")}>
            <Redo2Icon />
          </Button>
          <Button size="sm" variant="ghost">
            <CopyIcon aria-hidden />
            {t("duplicate")}
          </Button>
          <Button size="sm" variant="outline">
            {t("addToTheTeam")}
          </Button>
        </span>
      </div>
    </Doc>
  );
}

// ---------------------------------------------------------------- the editor

type NodeProps = {
  role: string;
  who?: string;
  category: string;
  share: number;
  hours: string;
  flag?: string;
  className?: string;
  locked?: boolean;
};

/** In rem, so the card grows with the reader's font. Four rows, always in the same place. */
function Node({ role, who, category, share, hours, flag, className, locked = false }: NodeProps) {
  const t = useSay();
  const f = useFigures();
  const Icon = who ? UserIcon : UserRoundSearchIcon;
  return (
    <div
      className={cn(
        "flex h-32 w-60 flex-col rounded-lg border bg-card px-4 py-3 text-card-foreground shadow-sm",
        !who && "border-dashed border-muted-foreground shadow-none",
        className,
      )}
    >
      <div className="flex h-6 items-center gap-1">
        <span className="min-w-0 flex-1 truncate text-body font-semibold">{role}</span>
        {!locked && (
          <span className="-me-2 flex text-muted-foreground" aria-hidden>
            <GripVerticalIcon className="size-4" />
            <EllipsisIcon className="size-4" />
          </span>
        )}
      </div>
      <span className="flex h-6 items-center gap-1.5 text-small">
        <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate">{who ?? t("openRole")}</span>
      </span>
      <span className="h-6 truncate text-small leading-6 text-muted-foreground">{category}</span>
      <span className="mt-auto flex h-6 items-center justify-between gap-2 text-caption">
        {flag ? (
          <span className="flex min-w-0 items-center gap-1.5 font-medium text-status-warn-text">
            <TriangleAlertIcon aria-hidden className="size-3 shrink-0" />
            <span className="truncate">{flag}</span>
          </span>
        ) : (
          <span className="text-muted-foreground tabular-nums">{f.percent(share)}</span>
        )}
        <span className="font-semibold whitespace-nowrap tabular-nums">{hours}</span>
      </span>
    </div>
  );
}

const leadOf = (f: Figures) => ({
  role: "Tech lead",
  who: "Marc Oliva",
  category: "Senior Developer",
  share: 100,
  hours: f.hours(1800),
});

/** A tree card as the canvas draws it, without the canvas: same rows, same class, same size. */
function TreeCard({
  card,
  look,
  editing = true,
}: {
  card: AssignmentCard;
  look?: TreeCardLook;
  editing?: boolean;
}) {
  const text = useTreeCardText(card);
  return (
    <div className="relative w-fit">
      <div
        style={TREE_CARD_SIZE}
        className={treeCardClassName({ openRole: !card.person, ...look })}
      >
        <TreeCardRows card={card} text={text} editing={editing} />
      </div>
      {editing && (
        <span aria-hidden className="absolute end-3 top-3 flex gap-4 text-muted-foreground">
          <GripVerticalIcon className="size-6 p-1" />
          <EllipsisIcon className="size-6 rounded-md border bg-background p-1" />
        </span>
      )}
    </div>
  );
}

/** Synthetic: the tech lead of the design system's team. */
const LEAD: AssignmentCard = {
  id: "lead",
  title: "Tech lead",
  person: "Marc Oliva",
  category: "Senior Developer",
  allocation: 100,
  allocatedWeeklyHours: 40,
  dates: null,
  nominalHours: 1800,
  effectiveHours: 1800,
  missingRate: false,
  outsidePeriod: null,
  overAllocated: null,
};

const OVER_WEEK = {
  start: "2027-03-01",
  end: "2027-03-05",
  figure: { percent: 130, over: true, aboveHundred: true },
  projects: [{ id: "p2", name: "Portal" }],
};

export function TreeCards() {
  const t = useSay();
  return (
    <Doc id="tree-card">
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        <Sample name={t("normal")}>
          <TreeCard card={LEAD} />
        </Sample>
        <Sample name={t("selected")}>
          <TreeCard card={LEAD} look={{ selected: true }} />
        </Sample>
        <Sample name={t("openRole")}>
          <TreeCard
            card={{
              ...LEAD,
              id: "ops",
              title: "DevOps",
              person: null,
              category: "DevOps Engineer",
              allocation: 50,
              effectiveHours: 900,
            }}
          />
        </Sample>
        <Sample name={t("overAllocation")}>
          <TreeCard card={{ ...LEAD, overAllocated: [OVER_WEEK] }} />
        </Sample>
        <Sample name={t("theCostIsMissing")}>
          <TreeCard card={{ ...LEAD, missingRate: true }} />
        </Sample>
        <Sample name={t("datesOutOfThePeriod")}>
          <TreeCard card={{ ...LEAD, outsidePeriod: { startsBefore: 14, endsAfter: null } }} />
        </Sample>
        <Sample name={t("lockedChosen")}>
          <TreeCard card={LEAD} editing={false} />
        </Sample>
        <Sample name={t("itCanBeDroppedHere")}>
          <TreeCard card={LEAD} look={{ dropTarget: true }} />
        </Sample>
        <Sample name={t("longText")}>
          <TreeCard
            card={{
              ...LEAD,
              title: t("headOfArchitectureAndPlatform"),
              person: "Maximiliana Echevarría Goikoetxea",
              missingRate: true,
              overAllocated: [OVER_WEEK],
            }}
          />
        </Sample>
      </div>
    </Doc>
  );
}

const WEEKS = [80, 80, 60, 80, 100, 130, 130, 100, 80, 40, 0, 0];

function BenchCard({
  name,
  category,
  today = 0,
  weeks,
  onTeam = false,
  over = false,
  vacancy = false,
  className,
}: {
  name: string;
  category: string;
  today?: number;
  weeks?: readonly number[];
  onTeam?: boolean;
  over?: boolean;
  vacancy?: boolean;
  className?: string;
}) {
  const t = useSay();
  const f = useFigures();
  const Icon = vacancy ? UserRoundSearchIcon : UserIcon;
  return (
    <div
      className={cn(
        "flex h-28 w-60 flex-col gap-1 rounded-lg border bg-card px-4 py-3 shadow-sm",
        vacancy && "border-dashed border-muted-foreground shadow-none",
        className,
      )}
    >
      <div className="flex items-center gap-1.5">
        <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-body font-semibold">{name}</span>
        <GripVerticalIcon aria-hidden className="-me-2 size-4 text-muted-foreground" />
      </div>
      <span className="truncate text-small text-muted-foreground">{category}</span>
      {!vacancy && (
        <div className="mt-auto flex items-end justify-between gap-3">
          <span className="flex h-6 items-end gap-0.5" aria-hidden>
            {(weeks ?? WEEKS).map((week, index) => (
              <span key={index} className="flex h-6 w-1.5 items-end rounded-xs bg-muted">
                <span
                  className={cn(
                    "w-full rounded-xs",
                    week > 100 ? "bg-brand-solid" : week > 0 ? "bg-brand/45" : "",
                  )}
                  style={{ height: `${Math.min(week, 100)}%` }}
                />
              </span>
            ))}
          </span>
          <span
            className={cn(
              "text-caption font-medium whitespace-nowrap tabular-nums",
              over ? "font-semibold text-brand-text" : "text-muted-foreground",
            )}
          >
            {onTeam
              ? t("onTheTeam")
              : over
                ? t("todayTooMuch", { percent: f.percent(today) })
                : t("today", { percent: f.percent(today) })}
          </span>
        </div>
      )}
    </div>
  );
}

export function BenchPiece() {
  const t = useSay();
  return (
    <Doc id="bench">
      <div className="overflow-hidden rounded-lg border">
        <div className="flex flex-wrap items-center gap-3 border-b bg-subtle px-4 py-2">
          <span className="text-body font-semibold">{t("bench")}</span>
          <span className="relative">
            <SearchIcon
              aria-hidden
              className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              aria-label={t("searchPerson")}
              placeholder={t("searchPerson")}
              className={cn(controlClassName(), "w-48 ps-9")}
            />
          </span>
          <div className="w-48">
            <Select aria-label={t("category")}>
              <option>{t("allCategories")}</option>
            </Select>
          </div>
          <span className="flex-1 text-small text-muted-foreground">{t("n15People")}</span>
          <Button size="sm" variant="outline">
            {t("addToTheTeam")}
          </Button>
        </div>
        <div className="flex flex-col gap-4 p-4">
          <div className="flex flex-col gap-2">
            <p className="text-small font-semibold">{t("seniorDeveloper4")}</p>
            <div className="flex flex-wrap gap-4">
              <BenchCard name="Marc Oliva" category="Senior Developer" today={80} />
              <BenchCard
                name="Inés Prado"
                category="Senior Developer"
                today={20}
                weeks={[20, 20, 20, 20, 0, 0, 0, 0, 0, 0, 0, 0]}
              />
              <BenchCard
                name="Pau Vidal"
                category="Senior Developer"
                today={130}
                over
                weeks={[130, 130, 130, 100, 100, 80, 80, 40, 0, 0, 0, 0]}
              />
              <BenchCard
                name="Lucía Ferrer"
                category="Senior Developer"
                today={50}
                weeks={[50, 50, 50, 50, 50, 50, 50, 50, 0, 0, 0, 0]}
                onTeam
              />
              <BenchCard name={t("openRole")} category="Senior Developer" vacancy />
            </div>
          </div>
        </div>
      </div>
    </Doc>
  );
}

export function Drag() {
  const t = useSay();
  const f = useFigures();
  return (
    <Doc id="drag">
      <div className="grid gap-6 sm:grid-cols-2">
        <Sample name={t("theGapItLeaves")}>
          <div className="h-32 w-60 rounded-lg border-2 border-dashed" />
        </Sample>
        <Sample name={t("whatYouCarry")}>
          <Node {...leadOf(f)} className="shadow-lg" />
        </Sample>
        <Sample name={t("destination")}>
          <div className="relative w-60 pb-4">
            <Node
              {...leadOf(f)}
              role="Project manager"
              who="Lucía Ferrer"
              category="Project Manager"
              className="border-2 border-brand-solid bg-selected text-selected-foreground"
            />
            <Chip tone="chosen" className="absolute start-4 bottom-1">
              {t("willReportToLucia")}
            </Chip>
          </div>
        </Sample>
        <Sample name={t("notPossibleHere")}>
          <Node {...leadOf(f)} className="border-dashed bg-muted shadow-none" />
        </Sample>
      </div>
    </Doc>
  );
}

function MarginBar({ margin, target }: { margin: number; target: number }) {
  const t = useSay();
  const f = useFigures();
  return (
    <div className="flex flex-col gap-1">
      <div className="relative h-2">
        <div className="flex h-2 overflow-hidden rounded-full bg-muted">
          <span className="bg-muted-foreground" style={{ width: `${100 - margin}%` }} />
          <span
            className={margin >= target ? "bg-status-ok" : "bg-status-warn"}
            style={{ width: `${margin}%` }}
          />
        </div>
        <span
          aria-hidden
          className="absolute -inset-y-1 w-0.5 bg-foreground"
          style={{ left: `${100 - target}%` }}
        />
      </div>
      <p className="flex justify-between text-caption text-muted-foreground tabular-nums">
        <span>{t("cost", { percent: f.percent(100 - margin) })}</span>
        <span>{t("target", { percent: f.percent(target) })}</span>
      </p>
    </div>
  );
}

function Headline({ state }: { state: "ok" | "warn" | "pending" }) {
  const t = useSay();
  const f = useFigures();
  return (
    <div className="flex h-48 flex-col gap-3 rounded-lg border p-4">
      <p className="text-small text-muted-foreground">
        <InfoTip
          label={t("whatItIsNetMargin")}
          title={t("netMargin")}
          formula={t("revenueTotalCost")}
        >
          {t("whatIsLeftAfterAll")}
        </InfoTip>
        {t("netMargin")}
      </p>
      <div className="flex flex-col items-start gap-1">
        <span className="text-page font-semibold whitespace-nowrap tabular-nums">
          {state === "pending"
            ? t("pending")
            : state === "ok"
              ? f.margin(38000, 31.7)
              : f.margin(12600, 10.5)}
        </span>
        {state === "pending" ? (
          <Chip tone="pending">{t("twoCostsAreMissing")}</Chip>
        ) : (
          <Chip tone={state}>{state === "ok" ? t("onTarget") : t("belowTarget")}</Chip>
        )}
      </div>
      <div className="mt-auto">
        {state === "pending" ? (
          <a href="#result" className="text-small underline underline-offset-4">
            {t("completeSeniorAndJunior")}
          </a>
        ) : (
          <MarginBar margin={state === "ok" ? 31.7 : 10.5} target={25} />
        )}
      </div>
    </div>
  );
}

function Lines() {
  const t = useSay();
  const f = useFigures();
  const lines = [
    [t("revenue"), f.euros(120000), false],
    [t("staffCost"), f.change(-68000), false],
    [t("extraCosts"), f.change(-4000), false],
    [t("overheadAndBuffer"), f.change(-10000), false],
    [t("netMargin"), f.euros(38000), true],
  ] as const;
  return (
    <dl className="divide-y rounded-lg border text-small">
      {lines.map(([name, value, total]) => (
        <div
          key={name}
          className={cn("flex justify-between gap-4 px-4 py-3", total && "bg-muted font-semibold")}
        >
          <dt>{name}</dt>
          <dd className="whitespace-nowrap tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Result() {
  const t = useSay();
  const f = useFigures();
  return (
    <Doc id="result">
      <div className="grid gap-4 xl:grid-cols-3">
        <Sample name={t("onTarget")}>
          <Headline state="ok" />
        </Sample>
        <Sample name={t("belowTarget")}>
          <Headline state="warn" />
        </Sample>
        <Sample name={t("incomplete")}>
          <Headline state="pending" />
        </Sample>
      </div>
      <div className="grid max-w-form gap-4">
        <div className="grid grid-cols-3 divide-x rounded-lg border">
          {(
            [
              [t("effectiveRate"), f.rate(64.5)],
              [t("effectiveHours"), f.hours(1860)],
              [t("team"), t("fourPeople")],
            ] as const
          ).map(([name, value]) => (
            <div key={name} className="flex min-w-0 flex-col gap-1 px-4 py-3">
              <span className="text-caption text-muted-foreground">{name}</span>
              <span className="text-heading font-semibold whitespace-nowrap tabular-nums">
                {value}
              </span>
            </div>
          ))}
        </div>
        <details open className="group">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-sm pb-3 text-body font-semibold pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
            <ChevronRightIcon
              aria-hidden
              className="size-4 transition-transform group-open:rotate-90"
            />
            {t("profitAndLoss")}
          </summary>
          <Lines />
        </details>
      </div>
    </Doc>
  );
}

export function ScenarioPiece() {
  const t = useSay();
  return (
    <Doc id="scenario-card">
      <div className="flex w-full max-w-standalone flex-col gap-6 rounded-xl border bg-card p-6">
        <div className="flex flex-col gap-1">
          <a
            href="#scenario-card"
            className="w-fit text-small text-muted-foreground hover:underline"
          >
            {t("customerPortal")}
          </a>
          <p className="font-heading text-page font-semibold">Plan A</p>
          <p className="text-small text-muted-foreground">{t("fixedPrice2Feb31")}</p>
        </div>
        <DecisionBox
          tone="ready"
          title={t("readyToChoose")}
          detail={t("teamAndCostsComplete")}
          actions={<Button size="sm">{t("chooseScenario")}</Button>}
        />
        <LineTabs
          label={t("scenarioCard")}
          tabs={[
            {
              value: "r",
              name: t("result"),
              content: (
                <div className="flex flex-col gap-4">
                  <Headline state="ok" />
                  <Lines />
                </div>
              ),
            },
            {
              value: "h",
              name: t("history"),
              count: 2,
              content: (
                <p className="text-body text-muted-foreground">{t("theScenariosRevisions")}</p>
              ),
            },
            {
              value: "d",
              name: t("details"),
              content: (
                <p className="text-body text-muted-foreground">
                  {t("projectPricingModelAndPeriod")}
                </p>
              ),
            },
          ]}
        />
      </div>
    </Doc>
  );
}

function Tools({ items }: { items: readonly (readonly [LucideIcon, string, boolean?])[] }) {
  return (
    <div className="flex w-fit flex-col gap-0.5 rounded-md border border-input bg-background p-0.5">
      {items.map(([Icon, name, on]) => (
        <button
          key={name}
          type="button"
          aria-label={name}
          aria-pressed={on}
          className={cn(
            "grid size-8 place-items-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:size-11",
            on &&
              "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
          )}
        >
          <Icon aria-hidden className="size-4" />
        </button>
      ))}
    </div>
  );
}

export function Canvas() {
  const t = useSay();
  return (
    <Doc id="canvas-tools">
      <div className="flex gap-12">
        <Sample name={t("tree")}>
          <div className="flex min-h-60 w-14 flex-col gap-2">
            <Tools
              items={[
                [NetworkIcon, t("tree"), true],
                [Rows3Icon, t("table"), false],
              ]}
            />
            <Tools
              items={[
                [ZoomInIcon, t("zoomIn")],
                [ZoomOutIcon, t("zoomOut")],
                [ScanIcon, t("seeAll")],
              ]}
            />
          </div>
        </Sample>
        <Sample name={t("table")}>
          <div className="flex min-h-60 w-14 flex-col gap-2">
            <Tools
              items={[
                [NetworkIcon, t("tree"), false],
                [Rows3Icon, t("table"), true],
              ]}
            />
          </div>
        </Sample>
      </div>
    </Doc>
  );
}

function Notice({
  tone,
  icon: Icon,
  children,
  action,
}: {
  tone: "plain" | "warn" | "bad";
  icon: LucideIcon;
  children: ReactNode;
  action?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-11 items-center gap-3 border-b px-4 py-1.5 text-small last:border-b-0",
        tone === "warn" && "tint-warn",
        tone === "bad" && "tint-bad",
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          "size-4 shrink-0",
          tone === "plain"
            ? "text-muted-foreground"
            : tone === "warn"
              ? "text-status-warn-text"
              : "text-status-bad-text",
        )}
      />
      <p className="min-w-0 flex-1">{children}</p>
      {action && (
        <Button size="xs" variant="outline">
          {action}
        </Button>
      )}
    </div>
  );
}

export function Notices() {
  const t = useSay();
  return (
    <Doc id="team-notices">
      <div className="overflow-hidden rounded-lg border">
        <Notice tone="bad" icon={TriangleAlertIcon} action={t("complete")}>
          {t("theCostOfSeniorAnd")}
        </Notice>
        <Notice tone="warn" icon={TriangleAlertIcon} action={t("see")}>
          {t("marcOlivaGoesOver100")}
        </Notice>
        <Notice tone="warn" icon={TriangleAlertIcon} action={t("see")}>
          {t("twoAssignmentsEndAfterThe")}
        </Notice>
        <Notice tone="plain" icon={LockIcon} action={t("undoTheChoice")}>
          {t("teamLockedItShowsThe")}
        </Notice>
      </div>
    </Doc>
  );
}
