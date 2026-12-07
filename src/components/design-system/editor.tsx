"use client";

import { cn } from "@/lib/utils";
import {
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
import { SummaryHeadline, SummaryLedger } from "@/components/summary/summary-ledger";
import type { Amount, Ledger } from "@/lib/summary/summary";
import { DuplicateButton } from "@/components/scenario/duplicate-scenario";
import { HistoryControls } from "@/components/scenario/history-controls";
import { SaveStateText } from "@/components/scenario/save-status";
import { ScenarioEditor, ScenarioStoreProvider } from "@/components/scenario/scenario-editor";
import { ScenarioCardView } from "@/components/scenario/scenario-card";
import { ScenarioBar } from "@/components/scenario/scenario-shell";
import { ScenarioStateChip } from "@/components/scenario/scenario-state-chip";
import { Doc, Sample } from "./doc";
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

// ---------------------------------------------------------------- the result

const SENIOR = "Senior Developer";
const JUNIOR = "Junior Developer";

/** Synthetic: a fixed price of 120.000 €, 38.000 € left at a 25 % target. */
const ON_TARGET: Ledger = {
  headline: {
    netMarginCents: 3_800_000,
    netMarginBasisPoints: 3167,
    status: "green",
    targetMarginBasisPoints: 2500,
  },
  figures: {
    revenueCents: 12_000_000,
    totalCostCents: 8_200_000,
    effectiveRateCents: 6452,
    effectiveHours: 1860,
  },
  lines: [
    { key: "revenue", cents: 12_000_000 },
    { key: "staffCost", cents: 6_800_000, effectiveHours: 1860 },
    { key: "extraCost", id: "cloud", label: "Cloud", kind: "recurring", cents: 400_000 },
    { key: "directCost", cents: 7_200_000 },
    { key: "directMargin", cents: 4_800_000, basisPoints: 4000 },
    { key: "overhead", cents: 600_000, basisPoints: 500 },
    { key: "buffer", cents: 400_000, basisPoints: 333 },
    { key: "totalCost", cents: 8_200_000 },
    { key: "netMargin", cents: 3_800_000, basisPoints: 3167 },
  ],
  categories: [
    {
      categoryId: "senior",
      name: SENIOR,
      effectiveHours: 1240,
      costPerHourCents: 3871,
      costCents: 4_800_000,
      activePeople: null,
    },
    {
      categoryId: "junior",
      name: JUNIOR,
      effectiveHours: 620,
      costPerHourCents: 3226,
      costCents: 2_000_000,
      activePeople: null,
    },
  ],
  warnings: [],
};

const BELOW_TARGET: Ledger = {
  ...ON_TARGET,
  headline: {
    ...ON_TARGET.headline,
    netMarginCents: 1_260_000,
    netMarginBasisPoints: 1050,
    status: "amber",
  },
  lines: ON_TARGET.lines.map((line) =>
    line.key === "netMargin" ? { ...line, cents: 1_260_000, basisPoints: 1050 } : line,
  ),
};

const NO_RATES: Exclude<Amount, number> = {
  state: "undetermined",
  missing: { categories: [SENIOR, JUNIOR], rates: "cost", price: false, period: false },
};

/** Synthetic: the same project before Senior and Junior have a cost. */
const PENDING: Ledger = {
  ...ON_TARGET,
  headline: {
    ...ON_TARGET.headline,
    netMarginCents: NO_RATES,
    netMarginBasisPoints: NO_RATES,
    status: null,
  },
  lines: ON_TARGET.lines.map((line) =>
    line.key === "revenue" || line.key === "extraCost"
      ? line
      : line.key === "directMargin" || line.key === "netMargin"
        ? { ...line, cents: NO_RATES, basisPoints: NO_RATES }
        : { ...line, cents: NO_RATES },
  ),
};

const TEAM = { people: 4, openRoles: 0 };

export function Result() {
  const t = useSay();
  const tSummary = useTranslations("Summary.headline");
  const named = (sample: string) => `${tSummary("netMargin")} · ${sample}`;
  return (
    <Doc id="result">
      {/* The app's own result, on synthetic figures. */}
      <div className="grid gap-4 xl:grid-cols-3">
        <Sample name={t("onTarget")}>
          <SummaryHeadline ledger={ON_TARGET} name={named(t("onTarget"))} />
        </Sample>
        <Sample name={t("belowTarget")}>
          <SummaryHeadline ledger={BELOW_TARGET} name={named(t("belowTarget"))} />
        </Sample>
        <Sample name={t("incomplete")}>
          <SummaryHeadline ledger={PENDING} completeHref="#result" name={named(t("incomplete"))} />
        </Sample>
      </div>
      {/* The key figures and the profit and loss: the scenario card's sample shows them whole. */}
    </Doc>
  );
}

export function ScenarioPiece() {
  const t = useSay();
  return (
    <Doc id="scenario-card">
      {/* The app's own card, as wide as the editor's panel. */}
      <div className="w-full max-w-[20.625rem] rounded-xl border bg-card p-4">
        <ScenarioCardView
          project={{
            id: "sample",
            name: t("customerPortal"),
            client: "Demo Client",
            pricingModel: "fixed",
            plannedPeriod: null,
            description: null,
          }}
          scenario={{ name: "Plan A", chosen: false, otherChosen: null }}
          span={{ start: "2027-02-02", end: "2027-03-31", workingDays: 42 }}
          decision={
            <DecisionBox
              tone="ready"
              title={t("readyToChoose")}
              detail={t("teamAndCostsComplete")}
              actions={<Button size="sm">{t("chooseScenario")}</Button>}
            />
          }
          result={
            <SummaryLedger ledger={ON_TARGET} team={TEAM} pricingModel="fixed" heading="hidden" />
          }
          history={<p className="text-body text-muted-foreground">{t("theScenariosRevisions")}</p>}
          historyCount={2}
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
