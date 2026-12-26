import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { currentSession, signUpOpen } from "@/auth/session";
import { InvitationsPanel } from "@/components/members/invitations-panel";
import { MembersList } from "@/components/members/members-list";
import { PageBar } from "@/components/shell/page-bar";
import { MembersLoading } from "@/components/shell/page-loading";
import { PageMain } from "@/components/shell/page-main";
import { memberOf } from "@/db/access";
import { db } from "@/db/client";
import { loadMembers } from "@/db/members";
import { env } from "@/env";
import { assertLocale, currentLocale } from "@/i18n/locale";
import { redirect } from "@/i18n/navigation";
import { invitationLink } from "@/lib/invitations/link";

import {
  changeRole,
  inviteMember,
  removeFromOrganization,
  revokeMemberInvitation,
} from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Members");
  return { title: t("title") };
}

// ADR 0015, amendment of 2026-11-23 (slice 4b): the members of the organization the session acts
// in. Every member sees names and roles; the owner also sees emails, invites and revokes, changes
// roles and removes members (slice 4c).
export default async function MembersPage() {
  await assertLocale();
  return (
    <PageMain centered>
      <Suspense fallback={<MembersLoading />}>
        <MembersContent />
      </Suspense>
    </PageMain>
  );
}

/** What this request's account sees: it reads the session and the membership. */
async function MembersContent() {
  const locale = await currentLocale();
  const session = await currentSession();
  if (!session) redirect({ href: "/sign-in", locale });
  const member = session && (await memberOf(db, session));
  if (!member) redirect({ href: "/organization", locale });
  if (!member) return null;

  const t = await getTranslations("Members");
  const organization = await getTranslations("Organization");
  const page = await loadMembers(db, member);
  return (
    <div className="flex w-full max-w-settings flex-col gap-8">
      <PageBar
        crumbs={[{ label: organization("title"), href: "/organization" }, { label: t("title") }]}
        title={t("title")}
      />
      <MembersList
        members={page.members}
        manage={
          member.capabilities.manage ? { changeRole, remove: removeFromOrganization } : undefined
        }
      />
      {page.invitations && (
        <InvitationsPanel
          invitations={page.invitations.map((invitation) => ({
            ...invitation,
            link: invitationLink(env.NEXT_PUBLIC_APP_URL, locale, invitation.id),
          }))}
          signUpOpen={signUpOpen()}
          invite={inviteMember}
          revoke={revokeMemberInvitation}
        />
      )}
    </div>
  );
}
