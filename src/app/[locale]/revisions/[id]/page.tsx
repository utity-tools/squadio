import type { Metadata } from "next";
import { SquarePenIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { CurrentAccount } from "@/components/account/current-account";
import { ChooseRevision } from "@/components/revisions/choose-revision";
import { ProposeAlternative } from "@/components/revisions/propose-alternative";
import { HistoryTimeline } from "@/components/revisions/history-timeline";
import { CHOSEN_CHIP_ID, RevisionCard } from "@/components/revisions/revision-card";
import { REVISION_NAME_ID, RevisionBarName } from "@/components/revisions/revision-header";
import { RevisionSummary } from "@/components/revisions/revision-summary";
import { RevisionTeam } from "@/components/revisions/revision-team";
import { RailToggle } from "@/components/scenario/rail-toggle";
import { ScenarioShell } from "@/components/scenario/scenario-shell";
import { AppShell } from "@/components/shell/app-shell";
import { Breadcrumbs } from "@/components/shell/breadcrumbs";
import { CurrentOrganization } from "@/components/shell/current-organization";
import { OrganizationLink } from "@/components/shell/organization-link";
import { Button } from "@/components/ui/button";
import { memberAccessContext } from "@/db/access";
import { db } from "@/db/client";
import { copyRevisionLink } from "@/db/copy-link";
import { loadAlternativeOrigin } from "@/db/load-alternative-origin";
import { loadRevision } from "@/db/load-revision";
import { loadRevisions } from "@/db/load-revisions";
import { currentAccessContext, currentMember } from "@/db/request-access";
import { assertLocale, currentLocale } from "@/i18n/locale";
import { Link, redirect } from "@/i18n/navigation";
import { revisionView } from "@/lib/revisions/revision-view";

import { chooseRevision, previewChoice, proposeAlternative } from "./actions";

/** Where the focus goes once a revision is chosen: its chip, or the bar's name with no panel. */
const FOCUS_TARGET_IDS = [CHOSEN_CHIP_ID, REVISION_NAME_ID];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("RevisionPage");
  return { title: t("title") };
}

/**
 * A revision's page (docs/domain.md, "Sharing a revision"; ADR 0013): read only, as it was
 * stored. Read with the member's organization when it holds the revision (ADR 0012), else as a
 * visitor, the demo template's or their copy's (ADR 0013, amendment of 2026-11-23); `?access=none`
 * takes rate access away (ADR 0005). Anyone else finds nothing.
 */
export default async function RevisionPage({
  params,
  searchParams,
}: PageProps<"/[locale]/revisions/[id]">) {
  await assertLocale();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const query = await searchParams;
  const access = typeof query.access === "string" ? query.access : undefined;
  const accessQuery = access === undefined ? {} : { access };

  const member = await currentMember();
  const memberContext = member && memberAccessContext(member, accessQuery);
  const asMember = memberContext && (await loadRevision(db, memberContext, id));
  const context = asMember ? memberContext : await currentAccessContext(accessQuery);
  const revision = asMember ?? (await loadRevision(db, context, id));
  if (!revision) {
    // A template revision's link, followed by a visitor who has a copy, leads to their copy of it.
    const href = await copyRevisionLink(db, context, id, accessQuery);
    if (href) redirect({ href, locale: await currentLocale() });
    notFound();
  }

  const view = revisionView(revision.view);
  const projects = await getTranslations("Projects");
  const revisions = await getTranslations("Revisions");
  const t = await getTranslations("RevisionPage");
  const suffix = access === undefined ? "" : `?access=${encodeURIComponent(access)}`;
  const { scenario } = revision;
  // «Proponer alternativa» copies the revision's money, so it needs rate access, and it writes a
  // team: a viewer, or a page with `?access=none`, is not offered it (ADR 0005, ADR 0015).
  const canPropose = context.rateAccess && context.readOnly !== true;
  // «Elegir esta revisión» writes a choice, which needs rate access too (docs/domain.md, "Choosing
  // a revision"); the server checks both again and reads the role inside the transaction.
  const canChoose = canPropose && (!member || !asMember || member.capabilities.choose);

  // Nobody signs in to the demo or a visitor's copy, so its revisions are visitors'.
  const anonymous = asMember ? "formerMember" : "visitor";
  // Who made each revision, when and why is open data, with or without rate access.
  const [history, origin] = await Promise.all([
    loadRevisions(db, context, revision.scenarioId),
    loadAlternativeOrigin(db, context, revision.scenarioId),
  ]);

  return (
    <AppShell
      scope="editor"
      card
      current="inside-projects"
      organization={
        <Suspense>
          <CurrentOrganization />
        </Suspense>
      }
      crumbs={
        <Breadcrumbs
          items={[
            { label: projects("title"), href: "/projects" },
            { label: scenario.project.name, href: `/projects/${scenario.project.id}${suffix}` },
            { label: scenario.name, href: `/scenarios/${revision.scenarioId}${suffix}` },
            { label: revisions("number", { number: revision.number }) },
          ]}
        />
      }
      account={
        <Suspense>
          <CurrentAccount />
        </Suspense>
      }
      sections={
        <Suspense>
          <OrganizationLink />
        </Suspense>
      }
    >
      <ScenarioShell
        // The bar says what to do; the card on the right says what the revision is (ADR 0017).
        header={
          <RevisionBarName revision={revision} scenarioName={view.scenarioName} query={suffix} />
        }
        actions={
          <>
            <Button asChild variant="ghost" size="sm" title={t("openScenario")}>
              <Link href={`/scenarios/${revision.scenarioId}${suffix}`}>
                <SquarePenIcon aria-hidden />
                <span className="lg:sr-only">{t("openScenario")}</span>
              </Link>
            </Button>
            {canPropose && (
              <ProposeAlternative revisionId={revision.id} send={proposeAlternative} />
            )}
            {canChoose && (
              <ChooseRevision
                revisionId={revision.id}
                number={revision.number}
                baseVersion={scenario.version}
                chosen={revision.chosen?.id === revision.id}
                access={access === "none" ? "none" : undefined}
                focusTargetIds={FOCUS_TARGET_IDS}
                preview={previewChoice}
                send={chooseRevision}
              />
            )}
            <RailToggle />
          </>
        }
        team={<RevisionTeam {...view} />}
        summaryFocusable={false}
        summary={
          <RevisionCard
            revision={revision}
            anonymous={anonymous}
            query={suffix}
            organization={
              <Suspense>
                <CurrentOrganization />
              </Suspense>
            }
            result={<RevisionSummary scenario={view.summary} />}
            history={
              <HistoryTimeline
                revisions={history}
                origin={origin}
                anonymous={anonymous}
                query={suffix}
                current={revision.id}
              />
            }
          />
        }
      />
    </AppShell>
  );
}
