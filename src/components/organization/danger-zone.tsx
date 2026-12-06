"use client";

import { Trash2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useActionState, useId, useRef, useState, useTransition } from "react";

import { DecisionDialog } from "@/components/decisions/decision-dialog";
import { StaysAndChanges } from "@/components/decisions/stays-and-changes";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { controlClassName } from "@/components/ui/field";
import { SettingsRow, SettingsSection } from "@/components/ui/settings";
import type { OrganizationCounts } from "@/db/organization-counts";
import { answered } from "@/lib/actions/answered";
import { deleteRows } from "@/lib/organizations/delete-rows";

/** What a delete form's Server Action returns: why it did not delete, or null. */
export type DeleteFormState = { error: "signed-out" | "no-organization" | "failed" | null };

/** The form sends the page's locale, so an action that navigates knows where to lead. */
export type DeleteAction = (previous: DeleteFormState, form: FormData) => Promise<DeleteFormState>;

const INITIAL: DeleteFormState = { error: null };
const FAILED: DeleteFormState = { error: "failed" };

const FIELD = controlClassName();

type Refused = { error: NonNullable<DeleteFormState["error"]>; attempt: number };

type OrganizationDialogProps = {
  name: string;
  /** What the organization holds, or null when it could not be read. */
  counts: OrganizationCounts | null;
  action: DeleteAction;
};

/**
 * D-11: deleting the organization says what it takes, from its counts, and works only once its
 * name is typed, so a slip cannot delete. It starts on the name; a refusal is read in the window,
 * which stays open (ADR 0012, "Deleting").
 */
function DeleteOrganizationDialog({ name, counts, action }: OrganizationDialogProps) {
  const t = useTranslations("Organization.delete");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [refused, setRefused] = useState<Refused | null>(null);
  const [busy, startTransition] = useTransition();
  const field = useRef<HTMLInputElement>(null);
  const id = useId();
  // The same name typed on another keyboard may compose its accents apart: compared as NFC.
  const ready = typed.trim().normalize("NFC") === name.trim().normalize("NFC");

  const send = () => {
    if (busy || !ready) return;
    const form = new FormData();
    form.set("locale", locale);
    startTransition(async () => {
      const next = await answered(action, () => FAILED)(INITIAL, form);
      if (next.error === null) {
        setOpen(false);
      } else {
        const error = next.error;
        setRefused((last) => ({ error, attempt: (last?.attempt ?? 0) + 1 }));
      }
    });
  };

  return (
    <DecisionDialog
      danger
      initialFocus={field}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setTyped("");
        setRefused(null);
      }}
      busy={busy}
      trigger={<Button variant="danger">{t("organization.open")}</Button>}
      title={t("organization.title", { name })}
      description={t("organization.description")}
      refusal={
        refused && {
          title: t("organization.refused"),
          message: t(`errors.${refused.error}`),
          attempt: refused.attempt,
        }
      }
      confirm={{
        label: t("organization.confirm"),
        busyLabel: t("deleting"),
        ready,
        describedBy: `${id}-label`,
        onConfirm: send,
      }}
      cancelLabel={t("cancel")}
      closeLabel={t("cancel")}
    >
      <StaysAndChanges
        rows={deleteRows(counts).map(({ kind, key, values }) => [
          kind,
          t(`organization.rows.${key}`, values),
        ])}
      />
      <form
        // Enter in the name deletes, once the name is right.
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
        className="flex flex-col gap-1.5"
      >
        <label id={`${id}-label`} htmlFor={`${id}-name`} className="text-body font-medium">
          {t("typeName", { name })}
        </label>
        <input
          ref={field}
          id={`${id}-name`}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          // The name that was sent stays as it was until the answer comes.
          readOnly={busy}
          className={FIELD}
        />
      </form>
    </DecisionDialog>
  );
}

/**
 * Deleting the account behind a confirmation window (ADR 0012, "Deleting"). The window says what
 * goes, starts on Cancel, and stays open while it works, so a failure is read in it.
 */
function DeleteAccountDialog({ action }: { action: DeleteAction }) {
  const t = useTranslations("Organization.delete");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(
    answered(action, () => FAILED),
    INITIAL,
  );
  const errorId = useId();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="danger">{t("account.open")}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent
        onEscapeKeyDown={(event) => {
          if (pending) event.preventDefault();
        }}
      >
        <AlertDialogHeader icon={<Trash2Icon />}>
          <AlertDialogTitle>{t("account.title")}</AlertDialogTitle>
          <AlertDialogDescription>{t("account.description")}</AlertDialogDescription>
        </AlertDialogHeader>
        <form action={formAction} className="flex flex-col gap-6">
          <input type="hidden" name="locale" value={locale} />
          {state.error && (
            <p id={errorId} role="alert" className="text-small text-status-bad-text">
              {t(`errors.${state.error}`)}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel type="button" disabled={pending}>
              {t("cancel")}
            </AlertDialogCancel>
            {/* Marked unavailable rather than disabled, so it keeps the focus while it works. */}
            <Button
              type="submit"
              variant="destructive"
              aria-disabled={pending}
              aria-describedby={state.error ? errorId : undefined}
              className="aria-disabled:opacity-50"
              onClick={(event) => {
                if (pending) event.preventDefault();
              }}
            >
              {pending ? t("deleting") : t("account.confirm")}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

type DangerZoneProps = {
  /** The organization the account owns, or null without one: then only the account can go. */
  organizationName: string | null;
  /** What the organization holds, for its window, or null when it could not be read. */
  counts: OrganizationCounts | null;
  deleteOrganization: DeleteAction;
  deleteAccount: DeleteAction;
};

/** Where the owner deletes the organization or their account, apart from everything else. */
export function DangerZone({
  organizationName,
  counts,
  deleteOrganization,
  deleteAccount,
}: DangerZoneProps) {
  const t = useTranslations("Organization.delete");
  return (
    <SettingsSection danger title={t("heading")}>
      {organizationName !== null && (
        <SettingsRow
          level={3}
          title={t("organization.heading")}
          description={t("organization.intro")}
        >
          <DeleteOrganizationDialog
            name={organizationName}
            counts={counts}
            action={deleteOrganization}
          />
        </SettingsRow>
      )}
      <SettingsRow level={3} title={t("account.heading")} description={t("account.intro")}>
        <DeleteAccountDialog action={deleteAccount} />
      </SettingsRow>
    </SettingsSection>
  );
}
