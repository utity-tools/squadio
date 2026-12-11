"use client";

import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, createContext, use, useEffect, useId, useRef, useState } from "react";

import { Swap } from "@/components/decisions/choice-sides";
import { DecisionDialog } from "@/components/decisions/decision-dialog";
import { focusFirst } from "@/components/decisions/focus";
import {
  type ChoiceRefusal,
  ChoiceConsequences,
  type ScenarioPreviewAnswer,
  type ScenarioPreviewRequest,
  choiceRefusalOf,
  useLeavingSide,
} from "@/components/scenario/choice-parts";
import { Button } from "@/components/ui/button";
import type { ColumnChoice as Choice, ComparisonColumn } from "@/lib/comparison/compare";

import { columnHeadId } from "./column-head";

// ADR 0017 (2026-12-03, choosing from the comparison) and the design system's s-01 and D-03:
// «Elegir» on a column, confirmed with the scenario page's dialog. The comparison has no editor
// store: the column carries the version and the result its page shows, and the Server Actions are
// the scenario page's own, which check rate access and the role again.

/** What a choice from a column sends: the scenario page's Server Action takes it as it is. */
export type ColumnChoiceRequest = { scenarioId: string; baseVersion: number; chosen: true };

/** The Server Action's answer, as far as the column reads it. */
export type ColumnChoiceAnswer =
  | {
      ok: true;
      /** After a visitor's first write: the copy's id for each template id. */
      renamed?: Record<string, string>;
    }
  | { ok: false; reason: string };

/** The Server Actions; fakes in tests. */
export type ColumnChoiceActions = {
  preview: (request: ScenarioPreviewRequest) => Promise<ScenarioPreviewAnswer>;
  send: (request: ColumnChoiceRequest) => Promise<ColumnChoiceAnswer>;
};

/** The scenario a choice was just made for, and when, until the page shows it chosen. */
type Pending = { id: string; at: number } | null;

/** The pending choice and its setter. */
type PendingColumnChoice = readonly [Pending, (pending: Pending) => void];

/** How long a choice waits for the page to show it: after that, a later visit is not told of it. */
const PENDING_MS = 10_000;

const PendingColumnChoiceContext = createContext<PendingColumnChoice | null>(null);

/**
 * Holds the choice just made above the comparison page, in the projects' layout: the page loads
 * again once the choice is made, and a visitor's first choice moves it to their copy's comparison,
 * a page of its own, so the column that asked is gone by then. State, not a ref, so the page may
 * show the choice before or after the answer arrives.
 */
export function ColumnChoiceProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending>(null);
  return (
    <PendingColumnChoiceContext value={[pending, setPending]}>
      {children}
    </PendingColumnChoiceContext>
  );
}

/**
 * The comparison's own holder where nothing holds the choice above it (a view rendered alone): the
 * layout's otherwise, which outlives the page.
 */
export function ColumnChoiceScope({ children }: { children: ReactNode }) {
  return use(PendingColumnChoiceContext) ? (
    children
  ) : (
    <ColumnChoiceProvider>{children}</ColumnChoiceProvider>
  );
}

function usePendingColumnChoice(): PendingColumnChoice {
  const pending = use(PendingColumnChoiceContext);
  if (!pending) throw new Error("A column's choice needs a ColumnChoiceScope above it");
  return pending;
}

const hidden = (chunks: ReactNode) => <span className="sr-only">{chunks}</span>;

export type ColumnChoiceProps = ColumnChoiceActions & {
  column: ComparisonColumn;
  /** What choosing it shows: its net margin and its categories without a rate. */
  choice: Choice;
  projectName: string;
  /**
   * Controlled, where something else opens the dialog too: the column's ⋯ (CP-06). Uncontrolled
   * otherwise.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Whether the column draws its own «Elegir»; not where a menu's item opens the dialog. */
  withButton?: boolean;
  /** Without its own button: what gets the focus back when the dialog closes, the ⋯. */
  returnFocus?: () => HTMLElement | null;
};

/**
 * «Elegir» on a column that is not chosen (docs/domain.md, "Choosing a scenario"): a dialog that
 * faces the project's chosen revision, which leaves, with the column's result, which enters, and
 * says what choosing does. A team with a category without a rate says why and offers no verb; a
 * team of no one cannot be chosen. A refusal is said in the dialog, which stays open.
 */
export function ColumnChoice({
  column,
  choice,
  projectName,
  preview,
  send,
  open: controlledOpen,
  onOpenChange,
  withButton = true,
  returnFocus,
}: ColumnChoiceProps) {
  const t = useTranslations("ScenarioChoice");
  const comparison = useTranslations("Comparison");
  const format = useFormatter();
  const leavingSide = useLeavingSide();
  const emptyId = useId();
  const [, setPending] = usePendingColumnChoice();
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlledOpen ?? ownOpen;
  const setOpen = (next: boolean) => {
    // Controlled while its owner passes `open`: then only the owner keeps it.
    if (controlledOpen === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState<ScenarioPreviewAnswer | null>(null);
  const [refusal, setRefusal] = useState<{ reason: ChoiceRefusal; attempt: number } | null>(null);
  // A choice made closes the dialog without giving the focus back: it goes to the column's head.
  const made = useRef(false);
  const { name, otherChosen } = column;
  const empty = column.people + column.openRoles === 0;
  const blocked = choice.missingRates.length > 0;
  // The revision that would leave is read when the dialog opens, so it is today's.
  const readsLeaving = open && !blocked && otherChosen !== null;

  useEffect(() => {
    if (!readsLeaving) return;
    let current = true;
    preview({ scenarioId: column.id }).then(
      (answer) => current && setLeaving(answer),
      () => current && setLeaving({ ok: false, reason: "failed" }),
    );
    return () => {
      current = false;
    };
  }, [readsLeaving, preview, column.id]);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    // Set before sending: the action refreshes the page, which may show the choice before the
    // answer arrives here.
    setPending({ id: column.id, at: Date.now() });
    let answer: ColumnChoiceAnswer;
    try {
      answer = await send({ scenarioId: column.id, baseVersion: column.version, chosen: true });
    } catch {
      answer = { ok: false, reason: "failed" };
    }
    setBusy(false);
    if (answer.ok) {
      // A visitor's first choice moves the comparison to their copy, with the copy's ids. The same
      // id again would tell of a choice the page may have shown already.
      const copy = answer.renamed?.[column.id];
      if (copy !== undefined && copy !== column.id) setPending({ id: copy, at: Date.now() });
      made.current = true;
      setOpen(false);
      return;
    }
    setPending(null);
    setRefusal((last) => ({
      reason: choiceRefusalOf(answer.reason),
      attempt: (last?.attempt ?? 0) + 1,
    }));
  };

  return (
    <>
      <DecisionDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setRefusal(null);
            setLeaving(null);
          }
        }}
        busy={busy}
        trigger={
          withButton ? (
            <Button
              type="button"
              size="sm"
              aria-disabled={empty || undefined}
              aria-describedby={empty ? emptyId : undefined}
              // Focusable while it cannot act, so its reason is heard.
              onClick={(event) => empty && event.preventDefault()}
              className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            >
              {comparison.rich("choose", { name, hidden })}
            </Button>
          ) : undefined
        }
        title={t(blocked ? "choose.blockedTitle" : "choose.title", { name, project: projectName })}
        description={
          blocked
            ? t("choose.missingRate", {
                categories: format.list(choice.missingRates, { type: "conjunction" }),
                count: choice.missingRates.length,
              })
            : t("choose.description", { project: projectName })
        }
        refusal={
          refusal && {
            title: t("choose.refusedTitle"),
            message: t(`refused.${refusal.reason}`),
            attempt: refusal.attempt,
          }
        }
        confirm={
          blocked
            ? null
            : {
                label: t("choose.button"),
                busyLabel: t("choose.busy"),
                ready: !busy,
                onConfirm: () => void confirm(),
              }
        }
        cancelLabel={t("cancel")}
        closeLabel={t("close")}
        onCloseAutoFocus={(event) => {
          if (made.current) {
            made.current = false;
            event.preventDefault();
            return;
          }
          // Radix gives the focus back to its trigger, which a dialog opened from a menu lacks.
          const owner = returnFocus?.();
          if (!owner) return;
          event.preventDefault();
          owner.focus();
        }}
      >
        {!blocked && (
          <>
            <Swap
              leaving={leavingSide(otherChosen, leaving)}
              entering={{ name, margin: choice.margin }}
            />
            <ChoiceConsequences name={name} categories={choice.categories} people={column.people} />
          </>
        )}
      </DecisionDialog>
      {empty && (
        <span id={emptyId} className="sr-only">
          {t("choose.emptyTeam")}
        </span>
      )}
    </>
  );
}

/**
 * Once the page shows the choice just made, moves the focus to the chosen column's head and says
 * so. Rendered once per comparison, so it outlives the column's «Elegir», which a chosen column no
 * longer offers.
 */
export function ChoiceAnnouncer({ columns }: { columns: readonly ComparisonColumn[] }) {
  const t = useTranslations("ScenarioChoice");
  const status = useRef<HTMLParagraphElement>(null);
  const chosen = columns.find((column) => column.chosen);
  const [pending, setPending] = usePendingColumnChoice();

  useEffect(() => {
    if (!chosen || pending?.id !== chosen.id) return;
    setPending(null);
    if (Date.now() - pending.at >= PENDING_MS) return;
    focusFirst([columnHeadId(chosen.id)]);
    if (status.current) status.current.textContent = t("chosen", { name: chosen.name });
  }, [chosen, pending, setPending, t]);

  return <p ref={status} role="status" className="sr-only" />;
}
