"use client";

import { ClockIcon, LogOutIcon, RefreshCwIcon, Trash2Icon, UserIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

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
import { Link } from "@/i18n/navigation";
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

function interrupts(status: SaveStatus): status is Interrupting {
  return Object.hasOwn(INTERRUPTING, status);
}

/**
 * The window that interrupts when saving stops for good (Errors board, section 4), beside the
 * header's status, which keeps saying why. A conflict has one safe way on, a reload; a deleted
 * copy, the app's Inicio (`/home`, not the landing at `/`) or a new demo; a session that ended, the
 * sign-in or the demo. None closes with
 * Escape or an outside click, which would leave edits that are never saved. The day's limit, and
 * a signed-in account on the demo, let the person keep looking, and do not come back.
 */
export function SaveStoppedDialog({ status }: { status: SaveStatus }) {
  const t = useTranslations("SaveStatus");
  const tDialog = useTranslations("SaveDialog");
  const [dismissed, setDismissed] = useState(false);
  if (!interrupts(status)) return null;
  const { icon, tone, dismissible } = INTERRUPTING[status];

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
          <AlertDialogTitle>{t(status)}</AlertDialogTitle>
          <AlertDialogDescription>{tDialog(status)}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {status === "conflict" && (
            <AlertDialogAction onClick={() => window.location.reload()}>
              {t("reload")}
            </AlertDialogAction>
          )}
          {status === "gone" && (
            <>
              <AlertDialogCancel asChild>
                <Link href="/home">{tDialog("home")}</Link>
              </AlertDialogCancel>
              <AlertDialogAction asChild>
                <Link href={`/scenarios/${GUIDE_SCENARIO_ID}`}>{tDialog("demo")}</Link>
              </AlertDialogAction>
            </>
          )}
          {status === "signed-out" && (
            <>
              <AlertDialogCancel asChild>
                <Link href={`/scenarios/${GUIDE_SCENARIO_ID}`}>{tDialog("demo")}</Link>
              </AlertDialogCancel>
              <AlertDialogAction asChild>
                <Link href="/sign-in">{tDialog("signIn")}</Link>
              </AlertDialogAction>
            </>
          )}
          {dismissible && <AlertDialogAction>{tDialog("keepLooking")}</AlertDialogAction>}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
