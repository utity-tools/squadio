"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type FormEvent, useEffect, useId, useRef, useState, useTransition } from "react";

import { DecisionDialog } from "@/components/decisions/decision-dialog";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { Field, controlClassName } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-layout";
import { ListRow, ListRows } from "@/components/ui/list-rows";
import { OptionCard } from "@/components/ui/option-card";
import type { PendingInvitation } from "@/db/members";
import { answered } from "@/lib/actions/answered";
import { INVITABLE_ROLES, MAX_INVITED_EMAIL } from "@/lib/invitations/rules";
import { cn } from "@/lib/utils";

/** What the invite form's Server Action returns: why it did not invite, and which invitation. */
export type InviteFormState = {
  error:
    | "blank"
    | "invalid"
    | "too-long"
    | "role"
    | "signed-out"
    | "not-owner"
    | "member"
    | "pending"
    | "limit"
    | "failed"
    | null;
  invitationId: string | null;
  /** What the form sent, given back when it is refused so nothing is typed twice. */
  values: { email: string; role: string } | null;
};

export type InviteAction = (previous: InviteFormState, form: FormData) => Promise<InviteFormState>;

export type RevokeFormState = { error: "signed-out" | "not-owner" | "not-found" | "failed" | null };

export type RevokeAction = (previous: RevokeFormState, form: FormData) => Promise<RevokeFormState>;

/** A pending invitation with the link the owner copies (invitationLink). */
export type InvitationWithLink = PendingInvitation & { link: string };

type InvitationsPanelProps = {
  invitations: InvitationWithLink[];
  /** Whether new accounts can sign up; without it only an existing account can accept. */
  signUpOpen: boolean;
  invite: InviteAction;
  revoke: RevokeAction;
};

const INVITE_INITIAL: InviteFormState = { error: null, invitationId: null, values: null };
const REVOKE_FAILED: RevokeFormState = { error: "failed" };
/** The invitation that could not be sent, with what was typed. */
const unsentInvitation = (_previous: InviteFormState, form: FormData): InviteFormState => ({
  error: "failed",
  invitationId: null,
  values: { email: String(form.get("email") ?? ""), role: String(form.get("role") ?? "") },
});
const EMAIL_ERRORS = new Set(["blank", "invalid", "too-long"]);

/**
 * Copies a link, then runs `done`. Without the clipboard (an insecure origin, a refusal) the link
 * stays shown, to select.
 */
const copyLink = (link: string, done: () => void) =>
  navigator.clipboard?.writeText(link).then(done, () => {});

/**
 * The owner's side of the members page (ADR 0015): the pending invitations, each with its link to
 * copy and a way to revoke it, and «Invitar», which creates one and gives its link in the same
 * dialog (A-06).
 */
export function InvitationsPanel({
  invitations,
  signUpOpen,
  invite,
  revoke,
}: InvitationsPanelProps) {
  const t = useTranslations("Members");
  const format = useFormatter();
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  // The invitation the invite dialog pointed at: already pending for the email typed.
  const [highlighted, setHighlighted] = useState<string | null>(null);
  // The invitation whose link was just copied.
  const [copied, setCopied] = useState<string | null>(null);
  const [revoked, setRevoked] = useState(0);

  // A revoked invitation leaves the list with the button that had the focus: the list's heading
  // takes it, so the keyboard keeps its place.
  useEffect(() => {
    if (revoked > 0) heading.current?.focus();
  }, [revoked]);

  // The status clears after a moment, so a second copy is announced too.
  useEffect(() => {
    if (copied === null) return;
    const timer = setTimeout(() => setCopied(null), 3000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = (invitation: InvitationWithLink) =>
    copyLink(invitation.link, () => setCopied(invitation.id));

  return (
    <section aria-labelledby={headingId} className="flex w-full flex-col gap-3 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={headingId} ref={heading} tabIndex={-1} className="text-title font-semibold">
          {t("invitations.heading")}
        </h2>
        <InviteDialog invite={invite} invitations={invitations} onShowPending={setHighlighted} />
      </div>
      <p className="text-body text-muted-foreground">
        {t("invitations.private")}
        {!signUpOpen && <> {t("invitations.signUpOff")}</>}
      </p>
      <span role="status" className="sr-only">
        {copied === null ? "" : t("invitations.copied")}
      </span>
      {invitations.length === 0 ? (
        <p className="text-body text-muted-foreground">{t("invitations.empty")}</p>
      ) : (
        <ListRows framed>
          {invitations.map((invitation) => (
            <ListRow
              key={invitation.id}
              id={`invitation-${invitation.id}`}
              tabIndex={-1}
              data-highlighted={invitation.id === highlighted || undefined}
              onBlur={(event) => {
                // Shown until the focus leaves the row it was led to.
                if (!event.currentTarget.contains(event.relatedTarget)) setHighlighted(null);
              }}
              className={cn(
                "flex flex-col gap-2",
                "data-highlighted:bg-muted data-highlighted:ring-2 data-highlighted:ring-ring",
              )}
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-medium break-all">{invitation.email}</span>
                <span className="text-body">{t(`roles.${invitation.role}`)}</span>
                <span className="ml-auto text-body text-muted-foreground">
                  {t("invitations.expires", {
                    date: format.dateTime(invitation.expiresAt, { dateStyle: "medium" }),
                  })}
                </span>
              </div>
              <span className="font-mono text-caption break-all text-muted-foreground select-all">
                {invitation.link}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={t("invitations.copyLabel", { email: invitation.email })}
                  onClick={() => copy(invitation)}
                >
                  {t("invitations.copy")}
                </Button>
                {copied === invitation.id && (
                  // Seen here; the status above says it to a screen reader.
                  <span aria-hidden className="text-small text-muted-foreground">
                    {t("invitations.copied")}
                  </span>
                )}
                <RevokeDialog
                  invitation={invitation}
                  revoke={revoke}
                  onRevoked={() => setRevoked((count) => count + 1)}
                />
              </div>
            </ListRow>
          ))}
        </ListRows>
      )}
    </section>
  );
}

type InviteDialogProps = {
  invite: InviteAction;
  invitations: InvitationWithLink[];
  /** Leads to the invitation already pending for the email typed, which takes the focus. */
  onShowPending: (invitationId: string) => void;
};

type InviteDialogBodyProps = InviteDialogProps & {
  onCloseAutoFocus: (event: Event) => void;
  /** Told whether the invitation is on its way, so the dialog does not close meanwhile. */
  onBusyChange: (busy: boolean) => void;
};

/** A-06: «Invitar» opens the form; once the invitation exists, the same dialog gives its link. */
function InviteDialog({ invite, invitations, onShowPending }: InviteDialogProps) {
  const t = useTranslations("Members");
  const [open, setOpen] = useState(false);
  // Counts the openings: each one starts the form afresh, whatever the last one typed or made.
  const [opening, setOpening] = useState(0);
  // The pending invitation to show once the dialog has closed: it takes the focus, not «Invitar».
  const shown = useRef<string | null>(null);
  // While the invitation is being created nothing closes the dialog, so its answer is never lost.
  const busy = useRef(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && busy.current) return;
        if (next) setOpening((count) => count + 1);
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {t("invite.open")}
        </Button>
      </DialogTrigger>
      <InviteDialogBody
        key={opening}
        invite={invite}
        invitations={invitations}
        onShowPending={(invitationId) => {
          shown.current = invitationId;
          setOpen(false);
          onShowPending(invitationId);
        }}
        onBusyChange={(next) => {
          busy.current = next;
        }}
        onCloseAutoFocus={(event) => {
          const invitationId = shown.current;
          shown.current = null;
          const row = invitationId && document.getElementById(`invitation-${invitationId}`);
          // Revoked meanwhile, it is gone: the focus goes back to «Invitar».
          if (!row) return;
          event.preventDefault();
          row.focus();
        }}
      />
    </Dialog>
  );
}

function InviteDialogBody({
  invite,
  invitations,
  onShowPending,
  onCloseAutoFocus,
  onBusyChange,
}: InviteDialogBodyProps) {
  const t = useTranslations("Members");
  const [state, setState] = useState(INVITE_INITIAL);
  const [pending, startTransition] = useTransition();
  const [role, setRole] = useState<string>(INVITABLE_ROLES[0]);
  const [copied, setCopied] = useState(false);
  const roleGroup = useId();

  const copyButton = useRef<HTMLButtonElement>(null);

  const created = state.error === null && state.invitationId !== null;
  // The invitation just made, once the page lists it with its link.
  const made = created
    ? invitations.find((invitation) => invitation.id === state.invitationId)
    : undefined;
  // Made, and waiting for the refreshed page to list it: still busy, so it is not sent twice.
  const busy = pending || (created && !made);
  const madeId = made?.id;

  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);
  // The form's button leaves with the form: the link's copy takes the focus.
  useEffect(() => {
    if (madeId) copyButton.current?.focus();
  }, [madeId]);

  function submit(event: FormEvent<HTMLFormElement>) {
    if (busy) return;
    // Not the form's `action`: React would reset the fields after it, losing what was typed.
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      setState(await answered(invite, unsentInvitation)(state, data));
    });
  }

  if (made) {
    return (
      <FormDialog
        title={t("invite.madeTitle")}
        description={t("invite.madeDescription", { email: made.email })}
        closeLabel={t("invite.close")}
        onCloseAutoFocus={onCloseAutoFocus}
        footer={
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {t("invite.done")}
            </Button>
          </DialogClose>
        }
      >
        <p className="rounded-lg bg-subtle px-4 py-3 font-mono text-caption break-all select-all">
          {made.link}
        </p>
        <Button
          ref={copyButton}
          type="button"
          className="self-start"
          onClick={() => copyLink(made.link, () => setCopied(true))}
        >
          {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
          {copied ? t("invitations.copied") : t("invitations.copy")}
        </Button>
        <span role="status" className="sr-only">
          {copied ? t("invitations.copied") : ""}
        </span>
      </FormDialog>
    );
  }

  const emailError = state.error !== null && EMAIL_ERRORS.has(state.error) ? state.error : null;
  const otherError = state.error !== null && emailError === null ? state.error : null;

  return (
    <FormDialog
      title={t("invite.heading")}
      description={t("invite.intro")}
      closeLabel={t("invite.close")}
      onCloseAutoFocus={onCloseAutoFocus}
      onSubmit={submit}
      footer={
        <>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {t("invite.cancel")}
            </Button>
          </DialogClose>
          {/* Marked unavailable rather than disabled while it works, so it keeps the focus. */}
          <Button type="submit" aria-disabled={busy} className="aria-disabled:opacity-50">
            {busy ? t("invite.submitting") : t("invite.submit")}
          </Button>
        </>
      }
    >
      <Field label={t("invite.email")} error={emailError && t(`errors.${emailError}`)}>
        {(control) => (
          <input
            {...control}
            name="email"
            type="email"
            required
            maxLength={MAX_INVITED_EMAIL}
            autoComplete="off"
            className={controlClassName()}
          />
        )}
      </Field>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-body font-medium">{t("invite.role")}</legend>
        <div className="grid gap-2 @sm:grid-cols-2">
          {INVITABLE_ROLES.map((value) => (
            <OptionCard
              key={value}
              name="role"
              value={value}
              id={`${roleGroup}-${value}`}
              label={t(`roles.${value}`)}
              hint={t(`invite.roleHints.${value}`)}
              checked={role === value}
              onChange={() => setRole(value)}
            />
          ))}
        </div>
      </fieldset>
      {otherError && (
        <Alert tone="bad" role="alert">
          <p>
            {t(`errors.${otherError}`)}
            {otherError === "pending" && state.invitationId && (
              <>
                {" "}
                <button
                  type="button"
                  className="underline"
                  onClick={() => state.invitationId && onShowPending(state.invitationId)}
                >
                  {t("errors.pendingLink")}
                </button>
              </>
            )}
          </p>
        </Alert>
      )}
    </FormDialog>
  );
}

type RevokeDialogProps = {
  invitation: InvitationWithLink;
  revoke: RevokeAction;
  onRevoked: () => void;
};

type Refused = { error: NonNullable<RevokeFormState["error"]>; attempt: number };

/** D-10: revoking from a neutral button; the red comes with the confirmation. */
export function RevokeDialog({ invitation, revoke, onRevoked }: RevokeDialogProps) {
  const t = useTranslations("Members");
  const [open, setOpen] = useState(false);
  const [refused, setRefused] = useState<Refused | null>(null);
  const [busy, startTransition] = useTransition();
  // Once revoked, the dialog closes without taking the focus back to a button that is leaving.
  const revokedRef = useRef(false);

  const confirm = () => {
    const form = new FormData();
    form.set("invitationId", invitation.id);
    startTransition(async () => {
      const next = await answered(revoke, () => REVOKE_FAILED)({ error: null }, form);
      if (next.error === null) {
        revokedRef.current = true;
        setOpen(false);
        onRevoked();
      } else {
        const error = next.error;
        setRefused((last) => ({ error, attempt: (last?.attempt ?? 0) + 1 }));
      }
    });
  };

  return (
    <DecisionDialog
      danger
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setRefused(null);
      }}
      busy={busy}
      trigger={
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={t("invitations.revokeLabel", { email: invitation.email })}
        >
          {t("invitations.revoke")}
        </Button>
      }
      title={t("invitations.revokeTitle", { email: invitation.email })}
      description={t("invitations.revokeDescription")}
      refusal={
        refused && {
          title: t("invitations.revokeRefused"),
          message: t(`revokeErrors.${refused.error}`),
          attempt: refused.attempt,
        }
      }
      confirm={{
        label: t("invitations.confirmRevoke"),
        busyLabel: t("invitations.revoking"),
        ready: true,
        onConfirm: confirm,
      }}
      cancelLabel={t("invite.cancel")}
      closeLabel={t("invite.close")}
      onCloseAutoFocus={(event) => {
        if (revokedRef.current) event.preventDefault();
      }}
    />
  );
}
