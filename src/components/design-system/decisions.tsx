"use client";

import { cn } from "@/lib/utils";
import {
  ArrowRightIcon,
  BookmarkIcon,
  CircleCheckIcon,
  GitBranchIcon,
  LockIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CheckIcon } from "@/components/ui/checks";
import { Chip } from "@/components/ui/chip";
import { DECISION_TONES, DecisionBox } from "@/components/ui/decision-box";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Checks, Confirm, Swap, type Check, type Side } from "./decision-pieces";
import { Doc } from "./doc";
import { type Figures, useFigures } from "./figures";

const useSay = () => useTranslations("DesignSystem.samples.decisions");
type Say = ReturnType<typeof useSay>;

const planBOf = (t: Say, f: Figures): Side => ({
  label: t("noLongerTheChosenOne"),
  name: t("planBRevision1"),
  figure: f.margin(29400, 24.5),
  chip: <Chip tone="warn">{t("tight")}</Chip>,
});

const planAOf = (t: Say, f: Figures): Side => ({
  label: t("becomesTheChosenOne"),
  name: t("planARevision2"),
  figure: f.margin(38000, 31.7),
  chip: <Chip tone="ok">{t("onTarget")}</Chip>,
});

// ---------------------------------------------------------------- the decisions

const areasOf = (t: Say) => [
  t("team"),
  t("rates"),
  t("peoplesLoad"),
  t("extraCosts"),
  t("projectTerms"),
  t("calculationRules"),
];

const changedOf = (t: Say): readonly Check[] => [
  ["warn", t("load"), t("marcOlivaGoesOver100")],
  ["warn", t("price"), t("itHasGoneUpSince")],
];

function ChooseConfirm({
  trigger,
  number = 2,
  first = false,
  changes = true,
  failed = false,
  onConfirm,
}: {
  trigger: ReactNode;
  number?: number;
  first?: boolean;
  changes?: boolean;
  failed?: boolean;
  onConfirm?: () => void;
}) {
  const t = useSay();
  const f = useFigures();
  return (
    <Confirm
      trigger={trigger}
      title={t("chooseRevisionOfPlanA", { number })}
      description={t("itWillBeTheTeam")}
      confirm={t("chooseRevision", { number })}
      busy={t("choosing")}
      onConfirm={onConfirm}
    >
      <Swap
        from={first ? undefined : planBOf(t, f)}
        to={{
          ...planAOf(t, f),
          name: t("planARevision", { number }),
          ...(number === 1 && { figure: f.margin(38800, 32.3) }),
          ...(number > 2 && { figure: f.margin(39200, 32.7) }),
        }}
      />
      <div className="flex flex-col gap-2">
        <p className="text-body font-semibold">
          {changes ? t("twoChangesSinceItWas") : t("nothingHasChangedSinceIt")}
        </p>
        <Checks
          changed={changes ? changedOf(t) : []}
          same={changes ? areasOf(t).filter((_, index) => index !== 2 && index !== 4) : areasOf(t)}
        />
        {changes && (
          <p className="text-small text-muted-foreground">{t("theyDoNotPreventChoosing")}</p>
        )}
      </div>
      {failed && (
        <Alert tone="bad" role="alert">
          <AlertTitle>{t("itCouldNotBeChosen")}</AlertTitle>
          <p>{t("theScenarioHasChangedIn")}</p>
        </Alert>
      )}
    </Confirm>
  );
}

export function Boxes() {
  const t = useSay();
  return (
    <Doc id="decision-box">
      <div className="grid gap-4 xl:grid-cols-2">
        <DecisionBox
          tone="draft"
          title={t("draft")}
          detail={t("theTeamIsEmptyThere")}
          actions={
            <Button size="sm" variant="outline">
              {t("startFromAnExample")}
            </Button>
          }
        />
        <DecisionBox
          tone="blocked"
          title={t("itCannotBeChosenYet")}
          detail={t("theCostOfSeniorAnd")}
          actions={
            <Button size="sm" variant="outline">
              {t("completeCosts")}
            </Button>
          }
        />
        <DecisionBox
          tone="ready"
          title={t("readyToChoose")}
          detail={t("teamAndCostsComplete")}
          actions={<Button size="sm">{t("chooseScenario")}</Button>}
        />
        <DecisionBox
          tone="attention"
          title={t("itCanBeChosenWith")}
          detail={t("marginBelowTarget1Over")}
          actions={<Button size="sm">{t("chooseScenario")}</Button>}
        />
        <DecisionBox
          tone="alternative"
          title={t("alternativeToReview")}
          detail={t("marcProposedItFromPlan")}
          actions={
            <>
              <Button size="sm" variant="outline">
                {t("compare")}
              </Button>
              <Button size="sm">{t("chooseScenario")}</Button>
            </>
          }
        />
        <DecisionBox
          tone="chosen"
          title={t("chosenRevision2")}
          detail={t("teamLockedItIsThe")}
          actions={
            <Button size="sm" variant="outline">
              {t("undoTheChoice")}
            </Button>
          }
        />
      </div>
    </Doc>
  );
}

export function ChooseDemo() {
  const t = useSay();
  return (
    <Doc id="choose">
      <div className="flex flex-wrap gap-2">
        <ChooseConfirm trigger={<Button>{t("withChanges")}</Button>} />
        <ChooseConfirm
          changes={false}
          trigger={<Button variant="outline">{t("withoutChanges")}</Button>}
        />
        <ChooseConfirm
          first
          changes={false}
          trigger={<Button variant="outline">{t("theProjectsFirst")}</Button>}
        />
        <ChooseConfirm failed trigger={<Button variant="outline">{t("withAFailure")}</Button>} />
        <Confirm
          blocked
          trigger={<Button variant="outline">{t("notPossible")}</Button>}
          title={t("planACannotBeChosen")}
          description={t("itsStaffCostCannotBe")}
          confirm=""
          busy=""
        >
          <Alert tone="bad">
            <AlertTitle>{t("theCostOfSeniorAnd2")}</AlertTitle>
            <p>
              <a href="#choose" className="underline underline-offset-4">
                {t("completeCosts")}
              </a>
            </p>
          </Alert>
        </Confirm>
      </div>
    </Doc>
  );
}

function UnchooseConfirm({ trigger, onConfirm }: { trigger: ReactNode; onConfirm?: () => void }) {
  const t = useSay();
  return (
    <Confirm
      trigger={trigger}
      title={t("undoTheChoiceOfPlan")}
      description={t("customerPortalIsLeftWithout")}
      confirm={t("undoTheChoice")}
      busy={t("undoing")}
      onConfirm={onConfirm}
    >
      <ul className="divide-y rounded-lg border text-small">
        {(
          [
            [t("stays"), t("revision2WithItsTeam")],
            [t("changes"), t("theTeamCanBeEdited")],
            [t("changes"), t("its4PeopleStopCounting")],
          ] as const
        ).map(([kind, text]) => (
          <li key={text} className="flex gap-3 px-4 py-3">
            <span className="w-20 shrink-0 font-semibold">{kind}</span>
            <span className="text-muted-foreground">{text}</span>
          </li>
        ))}
      </ul>
    </Confirm>
  );
}

export function UnchooseDemo() {
  const t = useSay();
  return (
    <Doc id="unchoose">
      <div>
        <UnchooseConfirm trigger={<Button variant="outline">{t("undoTheChoice")}</Button>} />
      </div>
    </Doc>
  );
}

function SaveConfirm({ trigger, onConfirm }: { trigger: ReactNode; onConfirm?: () => void }) {
  const t = useSay();
  const f = useFigures();
  return (
    <Confirm
      trigger={trigger}
      title={t("saveRevision3")}
      description={t("aPictureOfTheTeam")}
      confirm={t("saveRevision3")}
      busy={t("saving")}
      onConfirm={onConfirm}
    >
      <Swap
        from={{ ...planAOf(t, f), label: t("latest"), name: t("revision2") }}
        to={{
          ...planAOf(t, f),
          label: t("now"),
          name: t("revision3"),
          figure: f.margin(39200, 32.7),
        }}
      />
    </Confirm>
  );
}

export function SaveDemo() {
  const t = useSay();
  return (
    <Doc id="save-revision">
      <div className="flex flex-wrap items-center gap-4">
        <SaveConfirm
          trigger={
            <Button variant="outline">
              <BookmarkIcon aria-hidden />
              {t("saveRevision")}
            </Button>
          }
        />
        <span className="flex items-center gap-2 text-small text-muted-foreground">
          <CheckIcon tone="ok" />
          {t("noChangesSinceRevision2")}
        </span>
      </div>
    </Doc>
  );
}

function ProposeConfirm({ trigger, onConfirm }: { trigger: ReactNode; onConfirm?: () => void }) {
  const t = useSay();
  return (
    <Confirm
      trigger={trigger}
      title={t("proposeAnAlternative")}
      description={t("createsADraftWithThis")}
      confirm={t("proposeAlternative")}
      busy={t("proposing")}
      onConfirm={onConfirm}
    >
      <div className="flex items-center gap-3 rounded-lg border p-4 text-small">
        <span className="font-semibold">{t("planARevision2")}</span>
        <ArrowRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="font-semibold wrap-anywhere">{t("planAAlternative")}</span>
        <Chip tone="alternative">{t("alternative")}</Chip>
      </div>
      <p className="text-small text-muted-foreground">{t("itWillBeInTo")}</p>
    </Confirm>
  );
}

export function ProposeDemo() {
  const t = useSay();
  return (
    <Doc id="propose">
      <div>
        <ProposeConfirm
          trigger={
            <Button variant="outline">
              <GitBranchIcon aria-hidden />
              {t("proposeAlternative")}
            </Button>
          }
        />
      </div>
    </Doc>
  );
}

// ---------------------------------------------------------------- history

type Event = {
  id: number;
  kind: "saved" | "chosen" | "alternative";
  text: ReactNode;
  when: string;
  revision?: { number: number; figure: string; delta?: string; better?: boolean };
};

const eventsOf = (t: Say, f: Figures): readonly Event[] => [
  {
    id: 4,
    kind: "saved",
    text: t("inSSavedRevision3"),
    when: t("today1030"),
    revision: { number: 3, figure: f.margin(39200, 32.7), delta: f.change(1200), better: true },
  },
  {
    id: 3,
    kind: "chosen",
    text: t("lucAChoseTheScenario"),
    when: t("n27Nov0930"),
    revision: { number: 2, figure: f.margin(38000, 31.7), delta: f.change(-800) },
  },
  {
    id: 2,
    kind: "saved",
    text: t("lucASavedRevision1"),
    when: t("n25Nov1210"),
    revision: { number: 1, figure: f.margin(38800, 32.3) },
  },
  {
    id: 1,
    kind: "alternative",
    text: t("marcProposedThisAlternativeFrom"),
    when: t("n24Nov1645"),
  },
];

const DOTS = {
  saved: [BookmarkIcon, "bg-background text-muted-foreground ring-1 ring-border"],
  chosen: [CircleCheckIcon, "bg-brand-solid text-brand-solid-foreground"],
  alternative: [GitBranchIcon, "bg-alt text-alt-foreground"],
} as const;

function History({
  events: given,
  chosen = 2,
  money = true,
  onChoose,
}: {
  events?: readonly Event[];
  chosen?: number | null;
  money?: boolean;
  onChoose?: (number: number) => void;
}) {
  const t = useSay();
  const f = useFigures();
  const events = given ?? eventsOf(t, f);
  const latest = events.find((event) => event.revision)?.revision?.number;
  return (
    <ol role="list" className="flex flex-col">
      {events.map(({ id, kind, text, when, revision }, index) => {
        const [Icon, dot] = DOTS[kind === "chosen" && revision?.number !== chosen ? "saved" : kind];
        const isChosen = revision !== undefined && revision.number === chosen;
        return (
          <li key={id} className="relative flex gap-3 pb-6 last:pb-0">
            {index < events.length - 1 && (
              <span aria-hidden className="absolute start-3.5 top-8 bottom-0 w-px bg-border" />
            )}
            <span
              aria-hidden
              className={cn("grid size-7 shrink-0 place-items-center rounded-full", dot)}
            >
              <Icon className="size-4" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
              <p className="flex flex-wrap items-baseline gap-x-2 text-body">
                <span>{text}</span>
                <span className="text-caption text-muted-foreground">{when}</span>
              </p>
              {revision && (
                <div
                  className={cn(
                    "flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border px-4 py-3",
                    isChosen && "border-brand-solid",
                  )}
                >
                  <span className="flex min-w-40 flex-1 flex-wrap items-center gap-2">
                    <a
                      href="#history"
                      className="text-body font-semibold underline underline-offset-4"
                    >
                      {t("revision", { number: revision.number })}
                    </a>
                    {isChosen && <Chip tone="chosen">{t("chosen")}</Chip>}
                    {revision.number === latest && <Chip tone="muted">{t("latest")}</Chip>}
                  </span>
                  {money && (
                    <span className="flex items-baseline gap-2 text-small whitespace-nowrap tabular-nums">
                      <span className="font-semibold">{revision.figure}</span>
                      {revision.delta && (
                        <span
                          className={
                            revision.better ? "text-status-ok-text" : "text-status-bad-text"
                          }
                        >
                          {revision.delta}
                        </span>
                      )}
                    </span>
                  )}
                  <span className="flex gap-2">
                    {money && !isChosen && (
                      <ChooseConfirm
                        number={revision.number}
                        onConfirm={() => onChoose?.(revision.number)}
                        trigger={
                          <Button size="sm" variant="outline">
                            {t("choose")}
                          </Button>
                        }
                      />
                    )}
                  </span>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function HistoryDemo() {
  const t = useSay();
  const [view, setView] = useState("money");
  return (
    <Doc id="history">
      <Segmented aria-label={t("case")} value={view} onValueChange={setView}>
        <SegmentedItem value="money">{t("withCosts")}</SegmentedItem>
        <SegmentedItem value="open">{t("noAccess")}</SegmentedItem>
        <SegmentedItem value="empty">{t("empty")}</SegmentedItem>
      </Segmented>
      <div className="max-w-form">
        {view === "empty" ? (
          <DecisionBox
            tone="draft"
            title={t("noHistoryYet")}
            detail={t("saveARevisionBeforeSharing")}
            actions={
              <Button size="sm" variant="outline">
                {t("saveRevision")}
              </Button>
            }
          />
        ) : (
          <History money={view === "money"} />
        )}
      </div>
    </Doc>
  );
}

// ---------------------------------------------------------------- inbox

export function InboxDemo() {
  const t = useSay();
  const f = useFigures();
  const rows = [
    {
      tone: "alternative" as const,
      title: t("planAAlternative"),
      detail: t("customerPortalMarcProposedIt"),
      amount: f.margin(39200, 32.7),
      delta: f.change(1200),
      action: t("review"),
    },
    {
      tone: "ready" as const,
      title: t("cloudMigration"),
      detail: t("twoScenariosReadyNoneChosen"),
      amount: f.margin(54000, 28),
      delta: null,
      action: t("compare"),
    },
    {
      tone: "blocked" as const,
      title: t("bookingApp"),
      detail: t("oneScenarioACostIs"),
      amount: null,
      delta: null,
      action: t("complete"),
    },
  ];
  return (
    <Doc id="inbox">
      <ul className="@container divide-y rounded-lg border">
        {rows.map(({ tone, title, detail, amount, delta, action }) => {
          const { icon: Icon, disc } = DECISION_TONES[tone];
          return (
            <li
              key={title}
              className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 px-4 py-3 @xl:grid-cols-[2rem_minmax(0,1fr)_auto_7rem]"
            >
              <span
                aria-hidden
                className={cn("grid size-8 shrink-0 place-items-center rounded-full", disc)}
              >
                <Icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-body font-semibold">{title}</p>
                <p className="text-small text-muted-foreground">{detail}</p>
              </div>
              <div className="col-start-2 text-small tabular-nums @xl:col-start-auto @xl:text-end">
                {amount && <p className="font-semibold whitespace-nowrap">{amount}</p>}
                {delta && <p className="text-status-ok-text">{delta}</p>}
              </div>
              <Button
                size="sm"
                variant="outline"
                className="col-start-2 justify-self-start @xl:col-start-auto @xl:justify-self-end"
              >
                {action}
              </Button>
            </li>
          );
        })}
      </ul>
    </Doc>
  );
}

// ---------------------------------------------------------------- the whole flow, to click through

export function Flow() {
  const t = useSay();
  const f = useFigures();
  const [chosen, setChosen] = useState<number | null>(null);
  const [saved, setSaved] = useState(2);
  const [said, setSaid] = useState("");
  const extra: Event[] = Array.from({ length: saved - 2 }, (_, index) => ({
    id: 100 + index,
    kind: "saved" as const,
    text: t("youSavedRevision", { n: index + 3 }),
    when: t("now"),
    revision: {
      number: index + 3,
      figure: f.margin(39200, 32.7),
      delta: index === 0 ? f.change(1200) : undefined,
      better: true,
    },
  })).reverse();
  const choose = (number: number) => {
    setChosen(number);
    setSaid(t("revisionChosen", { number }));
  };
  const events = [
    ...extra,
    ...eventsOf(t, f)
      .slice(1)
      .map((event) => ({ ...event })),
  ];
  return (
    <Doc id="decision-flow">
      <div className="flex max-w-form flex-col gap-6 rounded-xl border bg-card p-6">
        <div className="flex flex-col gap-1">
          <p className="text-small text-muted-foreground">{t("customerPortal")}</p>
          <p className="font-heading text-page font-semibold">Plan A</p>
        </div>
        {chosen ? (
          <DecisionBox
            tone="chosen"
            title={t("chosenRevision", { chosen })}
            detail={t("teamLockedItIsThe")}
            actions={
              <UnchooseConfirm
                trigger={
                  <Button size="sm" variant="outline">
                    {t("undoTheChoice")}
                  </Button>
                }
                onConfirm={() => {
                  setChosen(null);
                  setSaid(t("theChoiceOfPlanA"));
                }}
              />
            }
          >
            <p className="flex items-center gap-2 border-t px-4 py-3 text-small text-muted-foreground">
              <LockIcon aria-hidden className="size-4" />
              {t("toChangeTheTeamUndo")}
            </p>
          </DecisionBox>
        ) : (
          <DecisionBox
            tone="ready"
            title={t("readyToChoose")}
            detail={t("teamAndCostsComplete")}
            actions={
              <>
                <SaveConfirm
                  trigger={
                    <Button size="sm" variant="outline">
                      {t("saveRevision")}
                    </Button>
                  }
                  onConfirm={() => {
                    setSaved(3);
                    setSaid(t("revision3Saved"));
                  }}
                />
                <ChooseConfirm
                  number={saved}
                  changes={false}
                  trigger={<Button size="sm">{t("choose")}</Button>}
                  onConfirm={() => choose(saved)}
                />
              </>
            }
          />
        )}
        <p role="status" className="text-small text-muted-foreground empty:hidden">
          {said}
        </p>
        <div className="flex flex-col gap-4">
          <h3 className="text-heading font-semibold">{t("history")}</h3>
          <History events={events} chosen={chosen} onChoose={choose} />
        </div>
      </div>
    </Doc>
  );
}
