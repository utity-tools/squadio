"use client";

import { BookmarkPlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";

import { type Side, Swap } from "@/components/decisions/choice-sides";
import { DecisionDialog } from "@/components/decisions/decision-dialog";
import { focusFirst } from "@/components/decisions/focus";
import { useActionRequest } from "@/components/decisions/use-action-request";
import { HISTORY_ID } from "@/components/revisions/history-id";
import { Button } from "@/components/ui/button";
import { type ChoiceSide, sideMargin } from "@/lib/revisions/choice-side";
import type { RevisionRequest } from "@/lib/scenarios/store";
import { ledger } from "@/lib/summary/summary";

import { BarRefusal } from "./bar-refusal";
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

const refusalOf = (reason: string): Refusal =>
  REFUSALS.find((known) => known === reason) ?? "failed";

/** How long the status region stays empty before it says the answer. */
const ANNOUNCE_DELAY_MS = 100;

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
  /**
   * Where it stands: the bar, an icon from lg; or the box that starts an empty history (the design
   * system's D-07), a named outline button.
   */
  variant?: "bar" | "box";
};

/** How long a success note floats under the button; a refusal stays until it is dismissed. */
const NOTE_MS = 5000;

/**
 * «Guardar revisión» in the scenario's header (docs/domain.md, "When one is made", and the design
 * system's D-05): with rate access only, since a revision holds the scenario's money (ADR 0005).
 * It first reads the latest revision: when the scenario as saved holds the same and no edit waits,
 * it says so and asks nothing; otherwise it asks to confirm, with the latest revision next to the
 * one it would make. Confirmed, it saves the changes left first, then says which revision it saved,
 * or which one it used again; the card's Historial tab lists it once the page loads again. The
 * answer is the store's, so the copy's page says it after a visitor's first revision moved the page
 * there; a refusal to save is said in the dialog, which stays open, unless it stopped saving and
 * the page's window says it. In the bar it is an icon from lg (ADR 0017), and its answer floats
 * under it, so the bar never moves: a success for a moment, a refusal until the next action or
 * until it is dismissed.
 */
export function ScenarioRevision({ send, preview, variant = "bar" }: ScenarioRevisionProps) {
  const t = useTranslations("SaveRevision");
  const store = useScenarioStore();
  const view = useScenarioView();
  const note = useStore(store, (state) => state.revisionNote);
  const status = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // Reading the latest revision, then saving one: each busy on its own.
  const reading = useActionRequest<never>();
  const checking = reading.busy;
  const { busy, refusal, run, refuse, forget } = useActionRequest<Refusal>();
  const [open, setOpen] = useState(false);
  const [sides, setSides] = useState<{ latest: ChoiceSide | null; next: number }>({
    latest: null,
    next: 1,
  });
  // A revision saved closes the dialog without giving the focus back: the box moves it on.
  const saved = useRef(false);

  // Cleared, then written a moment later: a region the move just mounted is on the page, empty,
  // before it speaks, and the same answer twice is heard twice.
  useEffect(() => {
    const region = status.current;
    if (!region) return;
    region.textContent = "";
    const answer = note?.answer;
    if (!answer?.ok) return;
    const text = t(answer.reused ? "reused" : "saved", { number: answer.number });
    const timer = setTimeout(() => {
      region.textContent = text;
    }, ANNOUNCE_DELAY_MS);
    const gone = setTimeout(() => {
      region.textContent = "";
    }, ANNOUNCE_DELAY_MS + NOTE_MS);
    return () => {
      clearTimeout(timer);
      clearTimeout(gone);
    };
  }, [note, t]);
  // A refusal stays until it is dismissed, or until the next step clears the store's note.
  const [dismissedSeq, setDismissedSeq] = useState<number | null>(null);

  if (!view.rateAccess) return null;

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
        saved.current = variant === "box";
        setOpen(false);
        if (variant !== "box") return;
        // The box goes once the history shows the revision: the focus follows it there, frame
        // by frame until the page draws it, for a second at most.
        let frames = 60;
        const follow = () => {
          if (!focusFirst([HISTORY_ID]) && --frames > 0) requestAnimationFrame(follow);
        };
        follow();
      },
    );

  const { latest, next } = sides;
  const label = t(checking ? "checking" : busy ? "busy" : "button");
  const trigger =
    variant === "box" ? (
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-disabled={checking || undefined}
        className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      >
        <BookmarkPlusIcon aria-hidden="true" />
        <span>{label}</span>
      </Button>
    ) : (
      <Button
        ref={button}
        type="button"
        variant="ghost"
        size="sm"
        aria-disabled={checking || undefined}
        title={label}
        className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      >
        <BookmarkPlusIcon aria-hidden="true" />
        <span className="lg:sr-only">{label}</span>
      </Button>
    );

  const dialog = (
    <DecisionDialog
      open={open}
      onOpenChange={(opening) => {
        // The trigger reads the latest revision first: the dialog opens only when it asks.
        if (opening) check();
        else setOpen(false);
      }}
      busy={busy}
      trigger={trigger}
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
        if (!saved.current) return;
        saved.current = false;
        event.preventDefault();
      }}
    >
      {open && <Sides latest={latest} next={next} />}
    </DecisionDialog>
  );

  // The bar's button, on the same page, says the answer: said here too, it would be heard twice.
  if (variant === "box") return dialog;

  return (
    <span className="relative inline-flex">
      {dialog}
      <span
        ref={status}
        role="status"
        className="absolute end-0 top-full z-popover mt-2 w-max max-w-64 rounded-md border bg-popover px-3 py-1.5 text-start text-small text-muted-foreground shadow-md empty:hidden"
      />
      {note && !note.answer.ok && dismissedSeq !== note.seq && (
        // Its own element for each answer, so the same refusal twice is said twice.
        <BarRefusal
          key={note.seq}
          onDismiss={() => {
            setDismissedSeq(note.seq);
            button.current?.focus();
          }}
        >
          {t(`refused.${refusalOf(note.answer.reason)}`)}
        </BarRefusal>
      )}
    </span>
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
