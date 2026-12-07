"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useActionState, useEffect, useId, useState, useTransition } from "react";

import { type StayOrChange, StaysAndChanges } from "@/components/decisions/stays-and-changes";
import { Button } from "@/components/ui/button";
import { DecisionBox } from "@/components/ui/decision-box";
import { StandaloneCard } from "@/components/ui/standalone";
import type { InvitationView as View } from "@/db/accept-invitation";
import { Link, useRouter } from "@/i18n/navigation";
import { answered } from "@/lib/actions/answered";

/** What accepting returns: why it did not happen, or null (it navigates away when it does). */
export type AcceptFormState = {
  error:
    | "signed-out"
    | "not-found"
    | "used"
    | "revoked"
    | "expired"
    | "unverified"
    | "already-member"
    | "failed"
    | null;
};

export type AcceptAction = (previous: AcceptFormState, form: FormData) => Promise<AcceptFormState>;

/** Makes the organization the session's active one, as the switcher does. */
export type OpenAction = (organizationId: string) => Promise<{ ok: boolean }>;

const INITIAL: AcceptFormState = { error: null };
type Refusal = NonNullable<View["refusal"]>;
/** An error said above the button: every one but the refusals, which take the box. */
type FormError = Exclude<AcceptFormState["error"], Refusal | null>;
const REFUSALS: readonly string[] = ["used", "revoked", "expired", "unverified", "already-member"];

/** An error that is one of the invitation's refusals, which the page says in its decision box. */
const isRefusal = (error: string | null): error is Refusal =>
  error !== null && REFUSALS.includes(error);

type InvitationViewProps = {
  invitationId: string;
  invitation: View;
  accept: AcceptAction;
  open: OpenAction;
  /** The title's level: 1 on its own page, lower where the design system draws it. */
  level?: 1 | 2 | 3;
};

/**
 * An invitation's card for the invited account (ADR 0015), on a standalone page: the organization,
 * who invites and the role, then (the design system's D-13) what the role will see and can do,
 * «Aceptar la invitación» and when it expires. Once it cannot be accepted, the title names the
 * organization only, and a decision box says why and leads out: a member to the organization,
 * anyone else to the start.
 */
export function InvitationView({
  invitationId,
  invitation,
  accept,
  open,
  level,
}: InvitationViewProps) {
  const t = useTranslations("Invitation");
  const format = useFormatter();
  const locale = useLocale();
  const boxId = useId();
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    answered(accept, () => ({ error: "failed" })),
    INITIAL,
  );
  const [opening, startOpening] = useTransition();
  const [openFailed, setOpenFailed] = useState(false);
  // A refusal heard on accepting replaces the form, as one read with the page does.
  const refusedNow = isRefusal(state.error) ? state.error : null;
  const refusal = refusedNow ?? invitation.refusal;

  useEffect(() => {
    if (refusedNow) document.getElementById(boxId)?.focus();
  }, [refusedNow, boxId]);

  /** «Abrir {organization}»: switches the session to it, as the switcher does, then goes there. */
  function openOrganization() {
    if (opening) return;
    setOpenFailed(false);
    startOpening(async () => {
      const result = await answered(open, () => ({ ok: false }))(invitation.organizationId);
      if (result.ok) router.push("/organization");
      else setOpenFailed(true);
    });
  }

  const organization = invitation.organizationName;
  const rows: readonly StayOrChange[] =
    invitation.role === "member"
      ? [
          ["sees", t("rows.member.sees")],
          ["can", t("rows.member.can")],
        ]
      : [
          ["sees", t("rows.viewer.sees")],
          ["cannot", t("rows.viewer.cannot")],
        ];

  return (
    <StandaloneCard
      level={level}
      // Once it cannot be accepted, the card names the organization only: it no longer invites.
      title={t(refusal === null ? "heading" : "headingRefused", { organization })}
      description={
        refusal === null
          ? t("intro", { inviter: invitation.inviterName, role: t(`roles.${invitation.role}`) })
          : undefined
      }
    >
      {refusal === null ? (
        <form action={formAction} className="flex flex-col gap-6">
          <input type="hidden" name="invitationId" value={invitationId} />
          <input type="hidden" name="locale" value={locale} />
          <StaysAndChanges rows={rows} />
          <div className="flex flex-col gap-2">
            {state.error && (
              <p role="alert" className="text-center text-small text-status-bad-text">
                {t(`errors.${state.error as FormError}`)}
              </p>
            )}
            {/* Marked unavailable rather than disabled while it works, so it keeps the focus. */}
            <Button
              type="submit"
              size="lg"
              aria-disabled={pending}
              className="aria-disabled:opacity-50"
              onClick={(event) => {
                if (pending) event.preventDefault();
              }}
            >
              {t("accept")}
            </Button>
            <p className="text-center text-small text-muted-foreground">
              {t("expires", {
                date: format.dateTime(invitation.expiresAt, { dateStyle: "medium" }),
              })}
            </p>
          </div>
        </form>
      ) : (
        <DecisionBox
          id={boxId}
          tone={refusal === "already-member" ? "chosen" : "attention"}
          title={t(`refusals.${refusal}.title`)}
          detail={t(`refusals.${refusal}.detail`, {
            inviter: invitation.inviterName,
            organization,
          })}
          actions={
            refusal === "already-member" ? (
              <Button
                size="sm"
                variant="outline"
                aria-disabled={opening}
                className="aria-disabled:opacity-50"
                onClick={openOrganization}
              >
                {t("open", { organization })}
              </Button>
            ) : (
              <Button asChild size="sm" variant="outline">
                <Link href="/">{t("toStart")}</Link>
              </Button>
            )
          }
        >
          {openFailed && (
            <p role="alert" className="border-t px-4 py-3 text-small text-status-bad-text">
              {t("errors.open", { organization })}
            </p>
          )}
        </DecisionBox>
      )}
    </StandaloneCard>
  );
}
