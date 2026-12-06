import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { currentSession } from "@/auth/session";
import { InvitationView } from "@/components/invitations/invitation-view";
import { chooseOrganization } from "@/components/shell/actions";
import { Standalone } from "@/components/ui/standalone";
import { invitationFor } from "@/db/accept-invitation";
import { db } from "@/db/client";
import { assertLocale } from "@/i18n/locale";

import { acceptMemberInvitation } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Invitation");
  return { title: t("title") };
}

/**
 * An invitation's page (ADR 0015, amendment of 2026-11-23): it exists only for the invited
 * account. Signed out, or signed in as anyone else, the page is not found, and nothing tells it
 * apart from an id that leads nowhere: neither the organization nor who invited is named. A
 * standalone page (P-06): the line below says which account accepting will add.
 */
export default async function InvitationPage({ params }: PageProps<"/[locale]/invitations/[id]">) {
  await assertLocale();
  const { id } = await params;
  const session = await currentSession();
  if (!session) notFound();
  const invitation = await invitationFor(db, session, id);
  if (!invitation) notFound();

  const t = await getTranslations("Invitation");
  return (
    <Standalone footer={t("signedInAs", { email: session.email })}>
      <InvitationView
        invitationId={id}
        invitation={invitation}
        accept={acceptMemberInvitation}
        open={chooseOrganization}
      />
    </Standalone>
  );
}
