"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { useStore } from "zustand";

import { type Side, Swap } from "@/components/decisions/choice-sides";
import { DecisionDialog } from "@/components/decisions/decision-dialog";
import { focusFirst } from "@/components/decisions/focus";
import { StaysAndChanges } from "@/components/decisions/stays-and-changes";
import { useActionRequest } from "@/components/decisions/use-action-request";
import { Button } from "@/components/ui/button";
import type { ChoiceRequest, SaveStatus } from "@/lib/scenarios/store";
import { ledger } from "@/lib/summary/summary";
import { cn } from "@/lib/utils";

import {
  type ChoiceRefusal,
  ChoiceConsequences,
  type ScenarioPreviewAnswer,
  type ScenarioPreviewRequest,
  choiceRefusalOf,
  useLeavingSide,
} from "./choice-parts";
import { SCENARIO_DECISION_ID, useMissingRates } from "./scenario-decision";
import { usePendingChoice, useScenarioStore, useScenarioView } from "./scenario-editor";

/** Why the choice waits, by save status: until the changes are saved, or until a reload. */
const WAITING: Record<
  SaveStatus,
  "unsaved" | "saveFailed" | "stopped" | "limit" | "signed-in" | null
> = {
  saved: null,
  waiting: "unsaved",
  saving: "unsaved",
  failed: "saveFailed",
  conflict: "stopped",
  gone: "stopped",
  refused: "stopped",
  limit: "limit",
  "signed-out": "stopped",
  "signed-in": "signed-in",
};

export type { ScenarioPreviewAnswer, ScenarioPreviewRequest };

export type ScenarioChoiceProps = {
  /** The page's scenario: the template's on a page the first choice moves to the copy's. */
  scenarioId: string;
  /** The Server Action that reads the revision that would leave; a fake in tests. */
  preview: (request: ScenarioPreviewRequest) => Promise<ScenarioPreviewAnswer>;
  /** The Server Action that chooses or unchooses the scenario; a fake in tests. */
  send: (request: ChoiceRequest) => Promise<unknown>;
  /**
   * Where the button stands: the decision box, or a row of the team's notices (E-09), smaller.
   * Only the box's says a choice is made and moves the focus: two would race to say it.
   */
  placement?: "box" | "notice";
};

/**
 * "Choose scenario" in the decision box, or "Unchoose" on a chosen one (docs/domain.md, "Choosing a
 * scenario", and the design system's D-03 and D-04): with rate access only. Choosing is confirmed
 * in a dialog that faces the project's chosen revision, which leaves (rule i), with the result the
 * page shows, which enters, and says what its revision keeps; unchoosing, in one that says in rows
 * what stays and what changes. A team with a category without a rate cannot be chosen (rule k), so
 * its dialog says why and offers no confirmation. The choice waits for the changes to be saved, and
 * a refusal is said in the dialog, which stays open. Once the page shows the choice made, also on
 * the copy's page after a first choice, the focus goes to the decision box, or back to the button
 * without one, and a status says so.
 */
export function ScenarioChoice({
  scenarioId,
  preview,
  send,
  placement = "box",
}: ScenarioChoiceProps) {
  const t = useTranslations("ScenarioChoice");
  const format = useFormatter();
  const store = useScenarioStore();
  const view = useScenarioView();
  const pendingChoiceRef = usePendingChoice();
  const saveStatus = useStore(store, (state) => state.saveStatus);
  // After a first choice the store holds the copy's id while the template's page is still shown.
  const moving = useStore(store, (state) => state.scenarioId !== scenarioId);
  const unsaved = useStore(store, (state) => state.history.pending.length > 0);
  const trigger = useRef<HTMLButtonElement>(null);
  // A choice made closes the dialog without giving the focus back: the page moves it to the box.
  const made = useRef(false);
  const status = useRef<HTMLParagraphElement>(null);
  const noteId = useId();
  const emptyId = useId();
  const [open, setOpen] = useState(false);
  const { busy, refusal, run, refuse, forget } = useActionRequest<ChoiceRefusal>();
  const [leaving, setLeaving] = useState<ScenarioPreviewAnswer | null>(null);
  const missingNames = useMissingRates();
  const { name, chosen, otherChosen } = view.scenario;
  // The revision that would leave is read when the dialog opens, so it is today's; with no other
  // scenario chosen there is none to read.
  const readsLeaving = open && !chosen && otherChosen !== null && view.rateAccess;

  useEffect(() => {
    if (!readsLeaving) return;
    let current = true;
    preview({ scenarioId: store.getState().scenarioId }).then(
      (answer) => current && setLeaving(answer),
      () => current && setLeaving({ ok: false, reason: "failed" }),
    );
    return () => {
      current = false;
    };
  }, [readsLeaving, preview, store]);

  // The page shows the choice it sent as made: here, or on the copy's page after the move, never
  // on the template's page that is about to go.
  useEffect(() => {
    if (placement === "notice" || open || moving || pendingChoiceRef.current !== chosen) return;
    pendingChoiceRef.current = null;
    if (!focusFirst([SCENARIO_DECISION_ID])) trigger.current?.focus();
    // Written once the region is on the page, so a region the move just mounted is heard too.
    if (status.current) status.current.textContent = t(chosen ? "chosen" : "unchosen", { name });
  }, [placement, open, moving, chosen, name, pendingChoiceRef, t]);

  // Without rate access there is nothing to freeze, and the server refuses it too (ADR 0005).
  if (!view.rateAccess) return null;
  // A team of no one commits to nothing: the button says when it can be chosen.
  const empty = !chosen && view.team.length === 0;
  const action = chosen ? "unchoose" : "choose";
  const blocked = missingNames.length > 0;
  const waiting = WAITING[saveStatus] ?? (unsaved ? "unsaved" : null);
  const ready = !waiting && !busy;

  const confirm = () => {
    if (!ready) return;
    pendingChoiceRef.current = !chosen;
    run(
      // The store answers for a request that never did, and says why it refused.
      () => store.getState().setChoice(!chosen, send),
      () => ({ ok: false as const, reason: "failed" }),
      (answer) => {
        if (answer.ok) {
          made.current = true;
          forget();
          // The next opening reads the revision that leaves again: this one has just changed.
          setLeaving(null);
          setOpen(false);
          return;
        }
        pendingChoiceRef.current = null;
        refuse(choiceRefusalOf(answer.reason));
      },
    );
  };

  return (
    <>
      {placement === "box" && <p ref={status} role="status" className="sr-only" />}
      <DecisionDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            forget();
            setLeaving(null);
          }
        }}
        busy={busy}
        trigger={
          <Button
            ref={trigger}
            variant={chosen ? "outline" : "default"}
            size={placement === "box" ? "sm" : "xs"}
            aria-disabled={empty || undefined}
            aria-describedby={empty ? emptyId : undefined}
            // Focusable while it cannot act, so its reason is heard.
            onClick={(event) => empty && event.preventDefault()}
            className={cn(
              "aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
              placement === "notice" && "pointer-coarse:min-h-11",
            )}
          >
            {t(`${action}.button`)}
          </Button>
        }
        title={t(blocked ? "choose.blockedTitle" : `${action}.title`, {
          name,
          project: view.project.name,
        })}
        description={
          blocked
            ? t("choose.missingRate", {
                categories: format.list(missingNames, { type: "conjunction" }),
                count: missingNames.length,
              })
            : t(`${action}.description`, { project: view.project.name })
        }
        refusal={
          refusal && {
            title: t(`${action}.refusedTitle`),
            message: t(`refused.${refusal.reason}`),
            attempt: refusal.attempt,
          }
        }
        confirm={
          blocked
            ? null
            : {
                label: t(`${action}.button`),
                busyLabel: t(`${action}.busy`),
                ready,
                describedBy: waiting ? noteId : undefined,
                onConfirm: () => void confirm(),
              }
        }
        cancelLabel={t("cancel")}
        closeLabel={t("close")}
        onCloseAutoFocus={(event) => {
          if (!made.current) return;
          made.current = false;
          event.preventDefault();
        }}
      >
        {!blocked &&
          (chosen ? (
            <Unchoosing />
          ) : (
            <>
              <FaceToFace otherChosen={otherChosen} leaving={leaving} />
              <Consequences name={name} />
            </>
          ))}
        {!blocked && (
          // Always there, so the reason is heard when it appears and when it goes.
          <p id={noteId} role="status" className="text-body text-muted-foreground empty:hidden">
            {waiting && t(`waiting.${waiting}`)}
          </p>
        )}
      </DecisionDialog>
      {empty && (
        // The box says the team is empty: the button's reason is only heard.
        <span id={emptyId} className="sr-only">
          {t("choose.emptyTeam")}
        </span>
      )}
    </>
  );
}

/**
 * The revision that leaves, the project's chosen one, and the result that enters, the page's own,
 * which the revision choosing makes or reuses holds (docs/domain.md, «The two face to face»).
 */
function FaceToFace({
  otherChosen,
  leaving,
}: {
  otherChosen: string | null;
  leaving: ScenarioPreviewAnswer | null;
}) {
  const view = useScenarioView();
  const leavingSide = useLeavingSide();
  if (!view.rateAccess) return null;
  const { netMarginCents, netMarginBasisPoints, status } = ledger(view).headline;
  const entering: Side = {
    name: view.scenario.name,
    margin: { netMarginCents, netMarginBasisPoints, status },
  };
  return <Swap leaving={leavingSide(otherChosen, leaving)} entering={entering} />;
}

/** What unchoosing keeps and what it changes (docs/domain.md, "Choosing a scenario"). */
function Unchoosing() {
  const t = useTranslations("ScenarioChoice.unchoose");
  const { team } = useScenarioView();
  const people = new Set(team.flatMap((member) => (member.person ? [member.person.id] : []))).size;
  return (
    <StaysAndChanges
      rows={[
        ["kept", t("keeps")],
        ["changes", t("edits")],
        // A team of open roles frees no one: that stays as it is.
        [people > 0 ? "changes" : "kept", t("frees", { count: people })],
      ]}
    />
  );
}

/** What choosing does, for the page's team. */
function Consequences({ name }: { name: string }) {
  const { team } = useScenarioView();
  const categories = new Set(team.map((member) => member.category.id)).size;
  const people = new Set(team.flatMap((member) => (member.person ? [member.person.id] : []))).size;
  return <ChoiceConsequences name={name} categories={categories} people={people} />;
}
