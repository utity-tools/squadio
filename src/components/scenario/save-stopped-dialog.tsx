"use client";

import { ClockIcon, LogOutIcon, RefreshCwIcon, Trash2Icon, UserIcon } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { type StayOrChange, StaysAndChanges } from "@/components/decisions/stays-and-changes";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Link, getPathname } from "@/i18n/navigation";
import { GUIDE_SCENARIO_ID } from "@/lib/demo/demo-ids";
import type { SaveStatus } from "@/lib/scenarios/store";

/** The stopped saves that interrupt, and whether the person may go on without saving. */
const INTERRUPTING = {
  conflict: { icon: <RefreshCwIcon />, tone: "warn", dismissible: false },
  gone: { icon: <Trash2Icon />, tone: "muted", dismissible: false },
  "signed-out": { icon: <LogOutIcon />, tone: "warn", dismissible: false },
  "signed-in": { icon: <UserIcon />, tone: "warn", dismissible: true },
  limit: { icon: <ClockIcon />, tone: "warn", dismissible: true },
} as const;

type Interrupting = keyof typeof INTERRUPTING;

/** Whether the page's window stops the editor for this status, and says why itself. */
export function interrupts(status: SaveStatus): status is Interrupting {
  return Object.hasOwn(INTERRUPTING, status);
}

/**
 * The window that interrupts when saving stops for good (Errors board, section 4), beside the
 * header's status, which keeps saying why. After a conflict or an ended session it says, in D-04's
 * rows (the design system's D-14), what is safe, all saved until the last save that landed, and
 * the steps that are lost. A conflict has one safe way on, a reload; a deleted
 * copy, the app's Inicio (`/home`, not the landing at `/`) or a new demo; a session that ended, the
 * demo and, while sign-up is open, the sign-in, which has no buttons otherwise. None closes with
 * Escape or an outside click, which would leave edits that are never saved. The day's limit, and
 * a signed-in account on the demo, let the person keep looking, and do not come back.
 */
export function SaveStoppedDialog({
  status,
  signUpOpen,
  savedAt,
  unsavedSteps,
  reload = () => window.location.reload(),
}: {
  status: SaveStatus;
  signUpOpen: boolean;
  /** When the last save in the page landed, or null before the first. */
  savedAt: Date | null;
  /** The steps not fully saved, which the page loses. */
  unsavedSteps: number;
  /** A conflict's way on; the design system's sample only closes the window. */
  reload?: () => void;
}) {
  const t = useTranslations("SaveStatus");
  const tDialog = useTranslations("SaveDialog");
  const format = useFormatter();
  // A whole load, not a client one: the page may be the demo already, and its editor has stopped.
  const demo = getPathname({ href: `/scenarios/${GUIDE_SCENARIO_ID}`, locale: useLocale() });
  const [dismissed, setDismissed] = useState(false);
  if (!interrupts(status)) return null;
  const { icon, tone, dismissible } = INTERRUPTING[status];
  // After these, a reload or a new sign-in starts again from what was saved.
  const lost =
    status === "conflict" ? "lostOnReload" : status === "signed-out" ? "lostOnLeaving" : null;
  const rows: StayOrChange[] = [];
  if (lost) {
    rows.push([
      "safe",
      savedAt
        ? tDialog("safeUntil", {
            time: format.dateTime(savedAt, { timeStyle: "short", timeZone: "Europe/Madrid" }),
          })
        : tDialog("safeAtOpening"),
    ]);
    if (unsavedSteps > 0) rows.push(["lost", tDialog(lost, { count: unsavedSteps })]);
  }

  return (
    <AlertDialog
      open={!(dismissible && dismissed)}
      onOpenChange={(open) => {
        if (!open && dismissible) setDismissed(true);
      }}
    >
      <AlertDialogContent
        onEscapeKeyDown={(event) => {
          if (!dismissible) event.preventDefault();
        }}
      >
        <AlertDialogHeader icon={icon} tone={tone}>
          <AlertDialogTitle>
            {status === "conflict" ? tDialog("conflictTitle") : t(status)}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {tDialog(status === "signed-out" && !signUpOpen ? "signed-out-closed" : status)}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {rows.length > 0 && <StaysAndChanges rows={rows} />}
        <AlertDialogFooter>
          {status === "conflict" && (
            <AlertDialogAction onClick={reload}>{tDialog("reload")}</AlertDialogAction>
          )}
          {status === "gone" && (
            <>
              <AlertDialogCancel asChild>
                <Link href="/home">{tDialog("home")}</Link>
              </AlertDialogCancel>
              <AlertDialogAction asChild>
                <a href={demo}>{tDialog("demo")}</a>
              </AlertDialogAction>
            </>
          )}
          {status === "signed-out" && signUpOpen && (
            <>
              <AlertDialogCancel asChild>
                <a href={demo}>{tDialog("demo")}</a>
              </AlertDialogCancel>
              <AlertDialogAction asChild>
                <Link href="/sign-in">{tDialog("signIn")}</Link>
              </AlertDialogAction>
            </>
          )}
          {status === "signed-out" && !signUpOpen && (
            <AlertDialogAction asChild>
              <a href={demo}>{tDialog("demo")}</a>
            </AlertDialogAction>
          )}
          {dismissible && <AlertDialogAction>{tDialog("keepLooking")}</AlertDialogAction>}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
