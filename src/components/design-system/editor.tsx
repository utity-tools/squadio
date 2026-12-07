"use client";

import { cn } from "@/lib/utils";
import {
  ChevronRightIcon,
  EllipsisIcon,
  GripVerticalIcon,
  LockIcon,
  NetworkIcon,
  Rows3Icon,
  ScanIcon,
  TriangleAlertIcon,
  ZoomInIcon,
  ZoomOutIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { DecisionBox } from "@/components/ui/decision-box";
import { Chip } from "@/components/ui/chip";
import { InfoTip } from "@/components/ui/info-tip";
import { LineTabs } from "@/components/ui/line-tabs";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import {
  TREE_CARD_SIZE,
  type TreeCardLook,
  TreeCardCopy,
  TreeCardRows,
  treeCardClassName,
  useTreeCardText,
} from "@/components/team-tree/tree-card";
import type { AssignmentCard } from "@/lib/team-tree/cards";
import { Bench } from "@/components/bench/bench";
import { DuplicateButton } from "@/components/scenario/duplicate-scenario";
import { HistoryControls } from "@/components/scenario/history-controls";
import { SaveStateText } from "@/components/scenario/save-status";
import { ScenarioEditor, ScenarioStoreProvider } from "@/components/scenario/scenario-editor";
import { ScenarioBar } from "@/components/scenario/scenario-shell";
import { ScenarioStateChip } from "@/components/scenario/scenario-state-chip";
import { Doc, Sample } from "./doc";
import { useFigures } from "./figures";
import { BASIS, id as memberId, save } from "./team-member";

const useSay = () => useTranslations("DesignSystem.samples.editor");

/** The save states the sample steps through, as the bar's status says them. */
const SAVES = ["saved", "saving", "failed"] as const;

/** The sample duplicates nothing: a click says, as the app would, that it could not. */
const failNothing = async () => ({ ok: false as const, reason: "failed" });

export function Bar() {
  const t = useSay();
  const [state, setState] = useState<(typeof SAVES)[number]>("saved");
  return (
    <Doc id="editor-bar">
      <Segmented
        aria-label={t("saved")}
        value={state}
        onValueChange={(value) => {
          const found = SAVES.find((save) => save === value);
          if (found) setState(found);
        }}
      >
        <SegmentedItem value="saved">{t("saved")}</SegmentedItem>
        <SegmentedItem value="saving">{t("saving2")}</SegmentedItem>
        <SegmentedItem value="failed">{t("failure")}</SegmentedItem>
      </Segmented>
      {/* The app's own bar and actions, on the sample's team: nothing it does is saved. */}
      <ScenarioStoreProvider>
        <ScenarioEditor scenarioId="bar-sample" editing={BENCH_EDITING} save={save}>
          <ScenarioBar
            className="rounded-lg border bg-card"
            header={
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate text-heading font-semibold">Plan A</span>
                <ScenarioStateChip chosen={false} alternative={false} />
              </span>
            }
            status={
              <span className="flex items-center gap-2 text-body text-muted-foreground">
                <span
                  className={cn(
                    "flex items-center gap-1.5",
                    state === "failed" && "text-status-bad-text",
                  )}
                >
                  <SaveStateText status={state} />
                </span>
                {state === "failed" && (
                  <Button size="xs" variant="outline">
                    {t("retry")}
                  </Button>
                )}
              </span>
            }
            actions={
              <>
                <HistoryControls />
                <DuplicateButton scenarioId="bar-sample" send={failNothing} inBar />
              </>
            }
          />
        </ScenarioEditor>
      </ScenarioStoreProvider>
    </Doc>
  );
}

// ---------------------------------------------------------------- the editor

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

/** Synthetic: the team member sample's people, one more taken 130% today, and a tech lead. */
const BENCH_EDITING = {
  basis: {
    ...BASIS,
    people: [
      ...BASIS.people,
      {
        id: memberId("e", 4),
        name: "Pau Vidal",
        categoryId: BASIS.categories[0]!.id,
        weeklyHours: 40,
        active: true,
        occupancy: 130,
      },
    ],
  },
  team: [
    {
      id: memberId("a", 1),
      projectRole: "Tech lead",
      categoryId: BASIS.categories[0]!.id,
      personId: memberId("e", 1),
      reportsTo: null,
      weeklyHours: 40,
      allocation: 100,
      startDate: BASIS.project.plannedPeriod!.start,
      endDate: BASIS.project.plannedPeriod!.end,
    },
  ],
  version: 1,
};

export function BenchPiece() {
  return (
    <Doc id="bench">
      {/* The app's own bench, on the sample's team: nothing it does is saved. */}
      <ScenarioStoreProvider>
        <ScenarioEditor scenarioId="bench-sample" editing={BENCH_EDITING} save={save}>
          <Bench day="2027-04-06" />
        </ScenarioEditor>
      </ScenarioStoreProvider>
    </Doc>
  );
}

export function Drag() {
  const t = useSay();
  const tTree = useTranslations("TeamTree");
  const lucia = "Lucía Ferrer";
  const manager: AssignmentCard = {
    ...LEAD,
    id: "manager",
    title: "Project manager",
    person: lucia,
    category: "Project Manager",
  };
  return (
    <Doc id="drag">
      {/* The app's own looks and copy: drawn without the canvas, nothing moves. */}
      <div className="grid gap-6 sm:grid-cols-2">
        <Sample name={t("theGapItLeaves")}>
          <TreeCard card={LEAD} look={{ gap: true }} editing={false} />
        </Sample>
        <Sample name={t("whatYouCarry")}>
          {/* The chip rides on the copy, which covers the destination: never under it. */}
          <div className="relative w-fit pb-3">
            <TreeCardCopy card={LEAD} />
            <Chip tone="chosen" className="absolute start-4 bottom-0 shadow-sm">
              {tTree("dropReportsTo", { name: lucia })}
            </Chip>
          </div>
        </Sample>
        <Sample name={t("destination")}>
          <TreeCard card={manager} look={{ dropTarget: true }} />
        </Sample>
        <Sample name={t("notPossibleHere")}>
          <TreeCard card={LEAD} look={{ blocked: true }} />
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
