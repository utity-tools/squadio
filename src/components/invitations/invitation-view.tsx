"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { StandaloneCard } from "@/components/ui/standalone";
import type { InvitationView as View } from "@/db/accept-invitation";
import { Link } from "@/i18n/navigation";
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

const INITIAL: AcceptFormState = { error: null };
type Refusal = NonNullable<View["refusal"]>;
const REFUSALS: readonly string[] = ["used", "revoked", "expired", "unverified", "already-member"];

/** An error that is one of the invitation's refusals, which the page words the same way. */
const isRefusal = (error: string): error is Refusal => REFUSALS.includes(error);

type InvitationViewProps = { invitationId: string; invitation: View; accept: AcceptAction };

/**
 * An invitation's card for the invited account (ADR 0015), on a standalone page: the organization,
 * who invites, the role, «Aceptar la invitación» and when it expires, or why it cannot be accepted.
 */
export function InvitationView({ invitationId, invitation, accept }: InvitationViewProps) {
  const t = useTranslations("Invitation");
  const format = useFormatter();
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(
    answered(accept, () => ({ error: "failed" })),
    INITIAL,
  );
  const { refusal } = invitation;

  return (
    <StandaloneCard
      title={t("heading", { organization: invitation.organizationName })}
      description={t("intro", {
        inviter: invitation.inviterName,
        role: t(`roles.${invitation.role}`),
      })}
    >
      <p className="text-center text-body text-balance text-muted-foreground">
        {t(`roleHints.${invitation.role}`)}
      </p>
      {refusal === null ? (
        <form action={formAction} className="flex flex-col gap-4 pt-4">
          <input type="hidden" name="invitationId" value={invitationId} />
          <input type="hidden" name="locale" value={locale} />
          {state.error && (
            <p role="alert" className="text-center text-small text-status-bad-text">
              {isRefusal(state.error) ? t(`refusals.${state.error}`) : t(`errors.${state.error}`)}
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
        </form>
      ) : (
        <div className="flex flex-col gap-4 pt-4">
          <p className="rounded-lg border px-4 py-3 text-center text-body">
            {t(`refusals.${refusal}`)}
          </p>
          {refusal === "already-member" && (
            <Button asChild size="lg" variant="outline">
              <Link href="/organization">{t("toOrganization")}</Link>
            </Button>
          )}
        </div>
      )}
    </StandaloneCard>
  );
}
