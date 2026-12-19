"use client";

import { BookmarkPlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { type Side, Swap } from "@/components/decisions/choice-sides";
import { DecisionDialog } from "@/components/decisions/decision-dialog";
import { focusFirst } from "@/components/decisions/focus";
import { useActionRequest } from "@/components/decisions/use-action-request";
import { HISTORY_ID } from "@/components/revisions/history-id";
import { Button } from "@/components/ui/button";
import { type ChoiceSide, sideMargin } from "@/lib/revisions/choice-side";
import type { RevisionRequest } from "@/lib/scenarios/store";
import { ledger } from "@/lib/summary/summary";

import { interrupts } from "./save-stopped-dialog";
import { useScenarioStore, useScenarioView } from "./scenario-editor";

/** The refusals the button names; anything else is a revision that failed. */
const REFUSALS = [
  "unsaved",
  "no-rate-access",
  "conflict",
  "not-found",
  "limit",
  "signed-out",
  "signed-in",
  "busy",
  "check-failed",
] as const;

type Refusal = (typeof REFUSALS)[number] | "failed";

export const refusalOf = (reason: string): Refusal =>
  REFUSALS.find((known) => known === reason) ?? "failed";

/** What reading a revision's preview sends: the scenario the page holds now. */
export type RevisionPreviewRequest = { scenarioId: string };

/**
 * The next revision's number; the latest one with its net margin, when it can be shown; and whether
 * the scenario as saved holds the same.
 */
export type RevisionPreviewAnswer =
  | { ok: true; next: number; latest: ChoiceSide | null; same: boolean }
  | { ok: false; reason: string };

export type ScenarioRevisionProps = {
  /** The Server Action that saves a revision; a fake in tests. */
  send: (request: RevisionRequest) => Promise<unknown>;
  /** The Server Action that reads the latest revision before asking; a fake in tests. */
  preview: (request: RevisionPreviewRequest) => Promise<RevisionPreviewAnswer>;
};

/**
 * Saving a revision (docs/domain.md, "When one is made", and the design system's D-05), for the
 * control that starts it and its `RevisionDialog`. It first reads the latest revision: when the
 * scenario as saved holds the same and no edit waits, it says so and asks nothing; otherwise it
 * asks to confirm, with the latest revision next to the one it would make. Confirmed, it saves the
 * changes left first. The answer is the store's, so the copy's page says it after a visitor's first
 * revision moved the page there; a refusal to save is said in the dialog, which stays open, unless
 * it stopped saving and the page's window says it.
 */
export function useSaveRevision({
  send,
  preview,
  onSaved,
}: ScenarioRevisionProps & { onSaved?: () => void }) {
  const store = useScenarioStore();
  // Reading the latest revision, then saving one: each busy on its own.
  const reading = useActionRequest<never>();
  const checking = reading.busy;
  const { busy, refusal, run, refuse, forget } = useActionRequest<Refusal>();
  const [open, setOpen] = useState(false);
  const [sides, setSides] = useState<{ latest: ChoiceSide | null; next: number }>({
    latest: null,
    next: 1,
  });

  /** Reads the latest revision, then says nothing changed or asks to confirm. */
  const check = () => {
    if (checking || busy) return;
    reading.run(
      () => preview({ scenarioId: store.getState().scenarioId }),
      (): RevisionPreviewAnswer => ({ ok: false, reason: "failed" }),
      (answer) => {
        const { noteRevision, history } = store.getState();
        if (!answer.ok) {
          // A preview that failed could not tell; one refused names why.
          const reason = refusalOf(answer.reason);
          noteRevision({ ok: false, reason: reason === "failed" ? "check-failed" : reason });
          return;
        }
        // Edits waiting to be saved differ from what the server compared.
        // The latest revision is the one before the next.
        if (answer.same && history.pending.length === 0) {
          noteRevision({ ok: true, number: answer.next - 1, reused: true });
          return;
        }
        setSides({ latest: answer.latest, next: answer.next });
        forget();
        setOpen(true);
      },
    );
  };

  const save = () =>
    run(
      // The store answers for a request that never did, and says why it refused.
      () => store.getState().saveRevision(send, { noteRefusal: false }),
      () => ({ ok: false as const, reason: "failed" }),
      (answer) => {
        if (!answer.ok) {
          // A refusal that stopped saving, such as a copy that is gone, is the page's window to
          // say: said here too, two dialogs would stack.
          if (interrupts(store.getState().saveStatus)) {
            setOpen(false);
            return;
          }
          refuse(refusalOf(answer.reason));
          return;
        }
        setOpen(false);
        onSaved?.();
      },
    );

  return { open, close: () => setOpen(false), checking, busy, refusal, sides, check, save };
}

/** The confirmation of a revision, which the control's `check` opens. */
export function RevisionDialog({
  revision: { open, close, busy, refusal, sides, save },
  onCloseAutoFocus,
}: {
  revision: ReturnType<typeof useSaveRevision>;
  /** Where the focus goes once it closes: no trigger of its own takes it back. */
  onCloseAutoFocus: () => void;
}) {
  const t = useTranslations("SaveRevision");
  const { latest, next } = sides;
  return (
    <DecisionDialog
      open={open}
      onOpenChange={(opening) => !opening && close()}
      busy={busy}
      title={t("confirm.title", { number: next })}
      description={t("confirm.description")}
      refusal={
        refusal && {
          title: t("confirm.refusedTitle"),
          message: t(`refused.${refusal.reason}`),
          attempt: refusal.attempt,
        }
      }
      confirm={{
        label: t("confirm.title", { number: next }),
        busyLabel: t("busy"),
        ready: true,
        onConfirm: save,
      }}
      cancelLabel={t("confirm.cancel")}
      closeLabel={t("confirm.close")}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        onCloseAutoFocus();
      }}
    >
      {open && <Sides latest={latest} next={next} />}
    </DecisionDialog>
  );
}

/**
 * «Guardar revisión» in the box that starts an empty history (the design system's D-07): with rate
 * access only, since a revision holds the scenario's money (ADR 0005). Its answer is said by the
 * bar's ⋯ (`ScenarioActions`), on the same page: said here too, it would be heard twice.
 */
export function ScenarioRevision({ send, preview }: ScenarioRevisionProps) {
  const t = useTranslations("SaveRevision");
  const view = useScenarioView();
  const button = useRef<HTMLButtonElement>(null);
  // A revision saved closes the dialog without giving the focus back: the box moves it on.
  const saved = useRef(false);
  const revision = useSaveRevision({
    send,
    preview,
    onSaved: () => {
      saved.current = true;
      // The box goes once the history shows the revision: the focus follows it there, frame
      // by frame until the page draws it, for a second at most.
      let frames = 60;
      const follow = () => {
        if (!focusFirst([HISTORY_ID]) && --frames > 0) requestAnimationFrame(follow);
      };
      follow();
    },
  });
  if (!view.rateAccess) return null;
  const { checking, busy, check } = revision;

  return (
    <>
      <Button
        ref={button}
        type="button"
        variant="outline"
        size="sm"
        aria-haspopup="dialog"
        aria-disabled={checking || undefined}
        onClick={check}
        className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      >
        <BookmarkPlusIcon aria-hidden="true" />
        <span>{t(checking ? "checking" : busy ? "busy" : "button")}</span>
      </Button>
      <RevisionDialog
        revision={revision}
        onCloseAutoFocus={() => {
          if (!saved.current) button.current?.focus();
          saved.current = false;
        }}
      />
    </>
  );
}

/**
 * The latest revision, with its stored net margin, and the one it would make, with the result the
 * page shows, which that revision holds (D-05). The first revision has no latest beside it.
 */
function Sides({ latest, next }: { latest: ChoiceSide | null; next: number }) {
  const t = useTranslations("SaveRevision.confirm");
  const view = useScenarioView();
  if (!view.rateAccess) return null;
  const { netMarginCents, netMarginBasisPoints, status } = ledger(view).headline;
  const leaving: Side | null = latest && {
    name: t("revision", { number: latest.number }),
    margin: sideMargin(latest),
  };
  const entering: Side = {
    name: t("revision", { number: next }),
    margin: { netMarginCents, netMarginBasisPoints, status },
  };
  return (
    <Swap
      leaving={leaving}
      entering={entering}
      labels={{ leaving: t("latest"), entering: t("now") }}
    />
  );
}
