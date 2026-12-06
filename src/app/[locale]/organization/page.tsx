import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";

import { currentSession } from "@/auth/session";
import { CurrentAccount } from "@/components/account/current-account";
import { DangerZone } from "@/components/organization/danger-zone";
import { OrganizationOverview } from "@/components/organization/organization-overview";
import { OwnOrganizations } from "@/components/organization/own-organizations";
import { StartOrganization } from "@/components/organization/start-organization";
import { AppShell } from "@/components/shell/app-shell";
import { chooseOrganization } from "@/components/shell/actions";
import { CurrentOrganization } from "@/components/shell/current-organization";
import { Breadcrumbs } from "@/components/shell/breadcrumbs";
import { OrganizationLink } from "@/components/shell/organization-link";
import { type Member, memberOf, visitorOrganization } from "@/db/access";
import { db } from "@/db/client";
import { countOrganization } from "@/db/organization-counts";
import { loadOrganizationOverview } from "@/db/organization-overview";
import { organizationsOf } from "@/db/switch-organization";
import { assertLocale, currentLocale } from "@/i18n/locale";
import { redirect } from "@/i18n/navigation";
import { VISITOR_COOKIE } from "@/lib/visitors/token";

import { deleteOrganization, deleteOwnAccount, startOrganization } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Organization");
  return { title: t("title") };
}

// ADR 0012: the signed-in account's organization, or the ways to start one. The active
// organization comes from the session, checked against the account's memberships; the URL never
// names it.
export default async function OrganizationPage() {
  await assertLocale();
  const t = await getTranslations("Organization");
  return (
    <AppShell
      scope="app"
      organization={
        <Suspense>
          <CurrentOrganization />
        </Suspense>
      }
      crumbs={<Breadcrumbs items={[{ label: t("title") }]} />}
      account={
        <Suspense>
          <CurrentAccount />
        </Suspense>
      }
      sections={
        <Suspense>
          <OrganizationLink current />
        </Suspense>
      }
    >
      <main className="flex flex-1 flex-col items-center gap-6 p-8 max-sm:px-4 max-sm:py-6">
        <Suspense>
          <OrganizationContent />
        </Suspense>
      </main>
    </AppShell>
  );
}

/**
 * What deleting the organization takes (D-11), or null if it could not be read: the window then
 * says that everything goes, and the page does not fail for it.
 */
async function deleteCounts(member: Member) {
  try {
    return await countOrganization(db, member);
  } catch (error) {
    unstable_rethrow(error);
    console.error(`countOrganization failed: ${error instanceof Error ? error.name : "unknown"}`);
    return null;
  }
}

/** What this request's account sees: it reads the session, the membership and the cookie. */
async function OrganizationContent() {
  const session = await currentSession();
  if (!session) redirect({ href: "/sign-in", locale: await currentLocale() });
  const member = session && (await memberOf(db, session));
  const overview = member && (await loadOrganizationOverview(db, member));
  if (overview) {
    return (
      <div className="flex w-full max-w-settings flex-col gap-8">
        <OrganizationOverview {...overview} />
        <OwnOrganizations
          organizations={await organizationsOf(db, member.userId)}
          activeId={member.organizationId}
          switchTo={chooseOrganization}
        />
        <DangerZone
          // Only the owner deletes the organization (ADR 0015); anyone deletes their account.
          organizationName={member.capabilities.manage ? overview.name : null}
          counts={member.capabilities.manage ? await deleteCounts(member) : null}
          deleteOrganization={deleteOrganization}
          deleteAccount={deleteOwnAccount}
        />
      </div>
    );
  }

  const t = await getTranslations("Organization");
  const cookie = (await cookies()).get(VISITOR_COOKIE)?.value;
  const canAdopt = (await visitorOrganization(db, cookie)) !== null;
  return (
    // One left-aligned column, as GitHub's «Create a new repository» (ADR 0017).
    <div className="flex w-full max-w-form flex-col gap-6">
      <div className="flex flex-col gap-1 border-b pb-6">
        <h1 className="text-page font-semibold">{t("startHeading")}</h1>
        <p className="text-muted-foreground">{t("startIntro")}</p>
      </div>
      <StartOrganization canAdopt={canAdopt} action={startOrganization} />
      {/* Leaving is a quiet way out, not a red box beside the form. */}
      <details className="border-t pt-6 text-small text-muted-foreground">
        <summary className="w-fit cursor-pointer rounded-sm py-1 hover:underline">
          {t("start.leave")}
        </summary>
        <div className="mt-3 text-foreground">
          <DangerZone
            organizationName={null}
            counts={null}
            deleteOrganization={deleteOrganization}
            deleteAccount={deleteOwnAccount}
          />
        </div>
      </details>
    </div>
  );
}
