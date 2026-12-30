"use client";

import { GitBranchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useRef, useState } from "react";

import { Inbox } from "@/components/dashboard/inbox";
import { ChooseRevision, type ChooseRevisionProps } from "@/components/revisions/choose-revision";
import { HistoryTimeline } from "@/components/revisions/history-timeline";
import { ProposeAlternative } from "@/components/revisions/propose-alternative";
import { ScenarioRevision } from "@/components/scenario/save-revision";
import { ScenarioActions } from "@/components/scenario/scenario-actions";
import { ScenarioChoice } from "@/components/scenario/scenario-choice";
import { ScenarioDecision } from "@/components/scenario/scenario-decision";
import { ScenarioEditor, ScenarioStoreProvider } from "@/components/scenario/scenario-editor";
import { Button } from "@/components/ui/button";
import { DecisionBox } from "@/components/ui/decision-box";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import type { AlternativeOrigin } from "@/db/load-alternative-origin";
import type { RevisionLine } from "@/db/load-revisions";
import type { Change } from "@/lib/revisions/change-check";
import { type RevisionMargin, revisionMargins } from "@/lib/revisions/revision-margins";
import type { ScenarioBasis } from "@/lib/scenarios/scenario-view";

import { Again } from "./again";
import { Doc, Sample } from "./doc";
import { usePortfolio } from "./portfolio-sample";
import { PLAN_A, PLAN_B, RESULT, TEAM, costedBasis, revisionOf } from "./scenario-sample";
import { Still } from "./still";
import { save } from "./team-member";

// The app's own decisions, on a plan that can be chosen. Their Server Actions answer here, so
// nothing is written; what is chosen or saved stays in its sample.

const useSay = () => useTranslations("DesignSystem.samples.decisions");

/** The scenario's page around a piece of it: its store and what it shows. */
function Plan({
  basis,
  version = 1,
  children,
}: {
  basis: ScenarioBasis;
  version?: number;
  children: ReactNode;
}) {
  return (
    <ScenarioStoreProvider>
      <ScenarioEditor scenarioId="sample" editing={{ basis, team: TEAM, version }} save={save}>
        {children}
      </ScenarioEditor>
    </ScenarioStoreProvider>
  );
}

const Samples = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap gap-x-8 gap-y-4">{children}</div>
);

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

/** What the change check finds: a person over 100 % and a price that went up. */
const CHANGES: Change[] = [
  { kind: "load", person: { id: "marc", name: "Marc Oliva" }, now: true, weeks: 2 },
  { kind: "price", then: 12_000_000, now: 12_600_000 },
];

function ChooseSample({
  changes = [],
  first = false,
  refused = false,
}: {
  changes?: Change[];
  /** The project's first choice: none leaves. */
  first?: boolean;
  refused?: boolean;
}) {
  const app = useTranslations("ChooseRevision");
  return (
    <Again done={app("chosen", { number: 2 })}>
      {(again) => (
        <ChooseRevision
          revisionId="sample-2"
          number={2}
          baseVersion={1}
          onChosen={again}
          preview={async () => ({
            ok: true,
            changes,
            leaving: first ? null : PLAN_B,
            entering: PLAN_A[2],
          })}
          send={async () => (refused ? { ok: false, reason: "conflict" } : { ok: true })}
        />
      )}
    </Again>
  );
}

const readsPlanB = async () => ({ ok: true as const, leaving: PLAN_B });
const refuses = async () => ({ ok: false as const, reason: "failed" });

export function ChooseDemo() {
  const { portal } = usePortfolio();
  const t = useSay();
  return (
    <Doc id="choose">
      <Samples>
        <Sample name={t("withChanges")}>
          <ChooseSample changes={CHANGES} />
        </Sample>
        <Sample name={t("withoutChanges")}>
          <ChooseSample />
        </Sample>
        <Sample name={t("theProjectsFirst")}>
          <ChooseSample first />
        </Sample>
        <Sample name={t("withAFailure")}>
          <ChooseSample refused />
        </Sample>
        <Sample name={t("notPossible")}>
          <Plan basis={costedBasis({ project: portal.name, missingRate: true })}>
            <div>
              <ScenarioChoice scenarioId="sample" preview={readsPlanB} send={refuses} />
            </div>
          </Plan>
        </Sample>
      </Samples>
    </Doc>
  );
}

export function UnchooseDemo() {
  const app = useTranslations("ScenarioChoice");
  const { portal } = usePortfolio();
  return (
    <Doc id="unchoose">
      <Again done={app("unchosen", { name: "Plan A" })}>
        {(again) => (
          <Plan basis={costedBasis({ project: portal.name, chosen: true })}>
            <ScenarioChoice
              scenarioId="sample"
              preview={readsPlanB}
              send={async () => {
                again();
                return { ok: true, version: 2, scenarioId: "sample" };
              }}
            />
          </Plan>
        )}
      </Again>
    </Doc>
  );
}

export function SaveDemo() {
  const { portal } = usePortfolio();
  const t = useSay();
  return (
    <Doc id="save-revision">
      <Samples>
        {[false, true].map((same) => (
          <Sample key={String(same)} name={t(same ? "withoutChanges" : "withChanges")}>
            {/* In the scenario's ⋯; duplicating is refused, since it would open the copy. */}
            <Plan basis={costedBasis({ project: portal.name })}>
              <div>
                <ScenarioActions
                  duplicate={refuses}
                  revision={{
                    preview: async () => ({ ok: true, next: 3, latest: PLAN_A[1], same }),
                    send: async () => ({
                      ok: true,
                      version: 2,
                      scenarioId: "sample",
                      revision: { id: "sample-3", number: 3 },
                      reused: false,
                    }),
                  }}
                />
              </div>
            </Plan>
          </Sample>
        ))}
      </Samples>
    </Doc>
  );
}

export function ProposeDemo() {
  const t = useSay();
  const app = useTranslations("ProposeAlternative");
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <Doc id="propose">
      <div>
        <Button
          ref={trigger}
          variant="outline"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          <GitBranchIcon aria-hidden />
          {app("button")}
        </Button>
      </div>
      {/* Proposing opens the alternative's page: here it is refused, so the sample stays. */}
      <ProposeAlternative
        revisionId="sample-2"
        send={refuses}
        source={{ scenarioName: "Plan A", number: 2 }}
        name={t("planAAlternative")}
        waits
        open={open}
        onOpenChange={setOpen}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          trigger.current?.focus();
        }}
      />
    </Doc>
  );
}

// ---------------------------------------------------------------- history

const line = (
  number: number,
  author: string,
  madeAt: string,
  reason: RevisionLine["reason"] = "saved",
) => ({ id: `sample-${number}`, number, author, madeAt: new Date(madeAt), reason });

const REVISIONS = [
  line(3, "Inés Prado", "2026-12-01T09:30:00.000Z"),
  line(2, "Lucía Ferrer", "2026-11-27T08:30:00.000Z", "chosen"),
  line(1, "Lucía Ferrer", "2026-11-25T11:10:00.000Z"),
];

const ORIGIN: AlternativeOrigin = {
  revision: { id: "plan-b-1", number: 1, scenarioId: "plan-b", scenarioName: "Plan B" },
  author: "Marc Oliva",
  derivedAt: new Date("2026-11-24T15:45:00.000Z"),
};

const difference = (now: number | object, before: number | object) =>
  typeof now === "number" && typeof before === "number" ? now - before : null;

const MARGINS = new Map<string, RevisionMargin>([
  ["sample-1", { ...PLAN_A[1], differenceCents: null }],
  [
    "sample-2",
    {
      ...PLAN_A[2],
      differenceCents: difference(PLAN_A[2].netMarginCents, PLAN_A[1].netMarginCents),
    },
  ],
  [
    "sample-3",
    {
      ...PLAN_A[3],
      differenceCents: difference(PLAN_A[3].netMarginCents, PLAN_A[2].netMarginCents),
    },
  ],
]);

export function HistoryDemo() {
  const t = useSay();
  const app = useTranslations("SaveRevision");
  const [view, setView] = useState("money");
  const [chosen, setChosen] = useState("sample-2");
  const sideOf = (id: string) => PLAN_A[id === "sample-1" ? 1 : id === "sample-2" ? 2 : 3];
  const choose: Omit<ChooseRevisionProps, "revisionId" | "number" | "onChosen" | "variant"> = {
    baseVersion: 1,
    preview: async ({ revisionId }) => ({
      ok: true,
      changes: [],
      leaving: sideOf(chosen),
      entering: sideOf(revisionId),
    }),
    send: async ({ revisionId }) => {
      setChosen(revisionId);
      return { ok: true };
    },
  };
  return (
    <Doc id="history">
      <Segmented aria-label={t("case")} value={view} onValueChange={setView}>
        <SegmentedItem value="money">{t("withCosts")}</SegmentedItem>
        <SegmentedItem value="open">{t("noAccess")}</SegmentedItem>
        <SegmentedItem value="empty">{t("empty")}</SegmentedItem>
      </Segmented>
      <Still>
        <div className="max-w-form">
          <HistoryTimeline
            // The flow above has the page's own.
            id="revision-history-sample"
            anonymous="visitor"
            revisions={
              view === "empty"
                ? []
                : REVISIONS.map((revision) => ({ ...revision, chosen: revision.id === chosen }))
            }
            origin={view === "empty" ? null : ORIGIN}
            margins={view === "money" ? MARGINS : undefined}
            choose={view === "money" ? choose : undefined}
            emptyAction={
              <Button size="sm" variant="outline">
                {app("button")}
              </Button>
            }
          />
        </div>
      </Still>
    </Doc>
  );
}

// ---------------------------------------------------------------- inbox

export function InboxDemo() {
  const portfolio = usePortfolio();
  return (
    <Doc id="inbox">
      <Still>
        <Inbox portfolio={portfolio} canDecide />
      </Still>
    </Doc>
  );
}

// ---------------------------------------------------------------- the whole flow, to click through

/** The scenario's page in small: its decision box and its history, from the first revision on. */
export function Flow() {
  const { portal } = usePortfolio();
  const history = useTranslations("ScenarioCard");
  const [revisions, setRevisions] = useState<Omit<RevisionLine, "chosen">[]>([]);
  const [chosen, setChosen] = useState(false);
  // The project's other plan is the chosen one until this one is.
  const [other, setOther] = useState<string | null>("Plan B");
  const [version, setVersion] = useState(1);
  const latest = revisions[0]?.number ?? 0;

  /** Makes a revision, or uses the latest again: the sample's team never changes. */
  const revise = (reason: RevisionLine["reason"]) => {
    if (latest > 0) return;
    setRevisions([
      { id: "sample-1", number: 1, author: "Lucía Ferrer", madeAt: new Date(), reason },
    ]);
  };
  const written = () => {
    setVersion(version + 1);
    return { ok: true as const, version: version + 1, scenarioId: "sample" };
  };
  const basis = costedBasis({
    project: portal.name,
    chosen,
    otherChosen: other,
    chosenRevision: chosen ? revisionOf(latest) : undefined,
  });
  return (
    <Doc id="decision-flow">
      <Still>
        <Plan basis={basis} version={version}>
          <div className="flex max-w-form flex-col gap-6 rounded-xl border bg-card p-6 max-sm:p-4">
            <div className="flex flex-col gap-1">
              <p className="text-small text-muted-foreground">{basis.project.name}</p>
              <p className="font-heading text-page font-semibold">{basis.scenario.name}</p>
            </div>
            <ScenarioDecision
              choice={
                <ScenarioChoice
                  scenarioId="sample"
                  preview={readsPlanB}
                  send={async (request) => {
                    if (request.chosen) revise("chosen");
                    setChosen(request.chosen);
                    setOther(null);
                    return written();
                  }}
                />
              }
            />
            <div className="flex flex-col gap-4">
              <h3 className="text-heading font-semibold">{history("history")}</h3>
              <HistoryTimeline
                anonymous="visitor"
                revisions={revisions.map((revision) => ({ ...revision, chosen }))}
                margins={revisionMargins(
                  revisions.map(({ id, number }) => ({ id, number, result: RESULT })),
                )}
                emptyAction={
                  <ScenarioRevision
                    preview={async () => ({ ok: true, next: 1, latest: null, same: false })}
                    send={async () => {
                      revise("saved");
                      return {
                        ...written(),
                        revision: { id: "sample-1", number: 1 },
                        reused: false,
                      };
                    }}
                  />
                }
              />
            </div>
          </div>
        </Plan>
      </Still>
    </Doc>
  );
}
