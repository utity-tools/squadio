"use client";

import { BookmarkPlusIcon, CopyIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { useStore } from "zustand";

import { ActionsMenu } from "@/components/ui/actions-menu";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import type { RevisionNote } from "@/lib/scenarios/store";

import { BarRefusal } from "./bar-refusal";
import { type SendDuplicate, useDuplicate } from "./duplicate-scenario";
import {
  RevisionDialog,
  type ScenarioRevisionProps,
  refusalOf,
  useSaveRevision,
} from "./save-revision";
import { useScenarioStore, useScenarioView } from "./scenario-editor";

export type ScenarioActionsProps = {
  /** The Server Action that duplicates the scenario; a fake in tests. */
  duplicate: SendDuplicate;
  /** The Server Actions that save a revision and read the latest one; fakes in tests. */
  revision: ScenarioRevisionProps;
};

/**
 * The scenario's secondary actions, «Duplicar» and «Guardar revisión», in the bar's ⋯ menu at every
 * width (ADR 0019, rule 4): with rate access only, since both copy restricted money (ADR 0005).
 * The menu goes once one is chosen, so what it is doing and what it answers float under ⋯, and the
 * bar never moves: a success for a moment, a refusal until the next action or until it is
 * dismissed. The focus always comes back to ⋯.
 */
export function ScenarioActions(props: ScenarioActionsProps) {
  // Nothing of it runs without rate access.
  return useScenarioView().rateAccess ? <Actions {...props} /> : null;
}

function Actions({ duplicate: send, revision: actions }: ScenarioActionsProps) {
  const t = useTranslations("ScenarioCard");
  const tDuplicate = useTranslations("DuplicateScenario");
  const tRevision = useTranslations("SaveRevision");
  const { scenario } = useScenarioView();
  const store = useScenarioStore();
  // After a first save the store holds the copy's id: the copy is what is duplicated.
  const scenarioId = useStore(store, (state) => state.scenarioId);
  // A save that failed or stopped keeps its changes pending, so duplicating still waits for them.
  const unsaved = useStore(store, (state) => state.history.pending.length > 0);
  const note = useStore(store, (state) => state.revisionNote);
  // The note another action, or its own button, has taken away; the store clears it on a change.
  const [dismissed, setDismissed] = useState<number | null>(null);
  const duplicating = useDuplicate(send);
  const revision = useSaveRevision(actions);
  const trigger = useRef<HTMLButtonElement>(null);
  const waitingId = useId();
  const nameId = useId();

  const shown = note && note.seq !== dismissed ? note : null;
  const dismissNote = () => setDismissed(note?.seq ?? null);
  const focusTrigger = () => trigger.current?.focus();
  // One at a time: duplicating opens the copy's page, over whatever the other had asked.
  const busy = duplicating.busy || revision.checking;
  const working = duplicating.busy
    ? tDuplicate("duplicating")
    : revision.checking
      ? tRevision("checking")
      : null;

  return (
    <span className="relative inline-flex">
      <ActionsMenu label={t("actions", { name: scenario.name })} triggerRef={trigger}>
        {/* Focusable while it cannot act, so its reason is heard; then the menu stays. */}
        <DropdownMenuItem
          aria-disabled={unsaved || busy || undefined}
          aria-labelledby={nameId}
          aria-describedby={unsaved ? waitingId : undefined}
          className="group/duplicate"
          onSelect={(event) => {
            if (unsaved || busy) return event.preventDefault();
            dismissNote();
            duplicating.duplicate(scenarioId);
          }}
        >
          <CopyIcon aria-hidden className="group-aria-disabled/duplicate:opacity-60" />
          <span className="flex min-w-0 flex-col py-1">
            <span id={nameId} className="group-aria-disabled/duplicate:opacity-60">
              {tDuplicate(duplicating.busy ? "duplicating" : "button")}
            </span>
            {unsaved && (
              // Its reason keeps its full contrast.
              <span id={waitingId} className="max-w-52 text-small text-muted-foreground">
                {tDuplicate("waiting")}
              </span>
            )}
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem
          aria-disabled={busy || undefined}
          className="aria-disabled:[&>*]:opacity-60"
          onSelect={(event) => {
            if (busy) return event.preventDefault();
            duplicating.forget();
            dismissNote();
            revision.check();
          }}
        >
          <BookmarkPlusIcon aria-hidden />
          <span>{tRevision(revision.checking ? "checking" : "button")}</span>
        </DropdownMenuItem>
      </ActionsMenu>
      <RevisionDialog revision={revision} onCloseAutoFocus={focusTrigger} />
      <span role="status" className={floating}>
        {working}
      </span>
      <RevisionSaid note={shown} />
      {duplicating.refusal && (
        <BarRefusal
          onDismiss={() => {
            duplicating.forget();
            focusTrigger();
          }}
        >
          {duplicating.refusal}
        </BarRefusal>
      )}
      {shown && !shown.answer.ok && (
        // Its own element for each answer, so the same refusal twice is said twice.
        <BarRefusal
          key={shown.seq}
          onDismiss={() => {
            dismissNote();
            focusTrigger();
          }}
        >
          {tRevision(`refused.${refusalOf(shown.answer.reason)}`)}
        </BarRefusal>
      )}
    </span>
  );
}

// Out of sight while empty, never `hidden`: a region must already be there to be heard when it speaks.
const floating =
  "absolute end-0 top-full z-popover mt-2 w-max max-w-64 rounded-md border bg-popover px-3 py-1.5 text-start text-small text-muted-foreground shadow-md empty:sr-only";

/** Long enough for a region just mounted to be on the page, empty, before it speaks. */
const ANNOUNCE_DELAY_MS = 100;

/** How long a success note floats under ⋯; a refusal stays until it is dismissed. */
const NOTE_MS = 5000;

/** Which revision was saved, or used again, for a moment. */
function RevisionSaid({ note }: { note: RevisionNote | null }) {
  const t = useTranslations("SaveRevision");
  const status = useRef<HTMLSpanElement>(null);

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

  return <span ref={status} role="status" className={floating} />;
}
