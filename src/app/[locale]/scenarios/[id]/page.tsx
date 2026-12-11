import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { z } from "zod";

import { signUpOpen } from "@/auth/session";
import { CurrentAccount } from "@/components/account/current-account";
import { Bench } from "@/components/bench/bench";
import { AlternativeOrigin } from "@/components/revisions/alternative-origin";
import { HistoryTimeline } from "@/components/revisions/history-timeline";
import { HistoryControls } from "@/components/scenario/history-controls";
import { SaveStatus } from "@/components/scenario/save-status";
import { ScenarioAnnouncer } from "@/components/scenario/scenario-announcer";
import { ScenarioDuplicate } from "@/components/scenario/duplicate-scenario";
import { ScenarioChoice } from "@/components/scenario/scenario-choice";
import { CompareWithOrigin } from "@/components/scenario/compare-with-origin";
import { ScenarioDecision } from "@/components/scenario/scenario-decision";
import { ScenarioEditor } from "@/components/scenario/scenario-editor";
import { ScenarioRevision } from "@/components/scenario/save-revision";
import { DecisionStatus } from "@/components/scenario/decision-status";
import { RailToggle } from "@/components/scenario/rail-toggle";
import { ScenarioBarName, ScenarioCard } from "@/components/scenario/scenario-card";
import {
  LiveScenarioCrumbs,
  LiveScenarioSummary,
  LiveScenarioTeam,
} from "@/components/scenario/scenario-live";
import { ScenarioShell } from "@/components/scenario/scenario-shell";
import { AppShell } from "@/components/shell/app-shell";
import { CurrentOrganization } from "@/components/shell/current-organization";
import { OrganizationLink } from "@/components/shell/organization-link";
import { db } from "@/db/client";
import { copyLink } from "@/db/copy-link";
import { loadAlternativeOrigin } from "@/db/load-alternative-origin";
import { loadRevisionResults } from "@/db/load-revision-results";
import { loadRevisions } from "@/db/load-revisions";
import { loadScenario } from "@/db/load-scenario";
import { currentAccessContext, currentMember } from "@/db/request-access";
import { memberPageContext } from "@/db/scenario-writes";
import { assertLocale, currentLocale } from "@/i18n/locale";
import { redirect } from "@/i18n/navigation";
import { abilitiesOf } from "@/lib/access/abilities";
import { madridToday } from "@/lib/bench/occupancy";
import { revisionMargins } from "@/lib/revisions/revision-margins";

import {
  duplicateScenario,
  previewRevision,
  previewScenarioChoice,
  saveRevision,
  saveScenario,
  setScenarioChoice,
} from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ScenarioPage");
  return { title: t("title") };
}

export default async function ScenarioPage({
  params,
  searchParams,
}: PageProps<"/[locale]/scenarios/[id]">) {
  await assertLocale();
  const { id } = await params;
  // An id that is not a UUID, or a scenario of another organization, is simply not found.
  if (!z.uuid().safeParse(id).success) notFound();
  // The member's organization when it holds the scenario (ADR 0012), or else the visitor's copy or
  // the demo template (ADR 0011); `?access=none` shows the page without rate access (ADR 0005,
  // amendment of 2026-10-21).
  const query = await searchParams;
  const member = await currentMember();
  const memberContext = await memberPageContext(db, member, id, query);
  const context = memberContext ?? (await currentAccessContext(query));
  // The bench says how busy people are today in Madrid (docs/domain.md): a value of the request,
  // never of a prerender.
  await connection();
  const today = madridToday(new Date());
  const scenario = await loadScenario(db, context, id, today);
  if (!scenario) {
    // A template link, followed by a visitor who has a copy, leads to their copy of it.
    const href = await copyLink(db, context, id, query);
    if (href) redirect({ href, locale: await currentLocale() });
    notFound();
  }
  // Who, why and when is open data; each one's figures are read only with rate access (ADR 0005).
  const [revisions, results] = await Promise.all([
    loadRevisions(db, context, id),
    loadRevisionResults(db, context, id),
  ]);
  const margins = context.rateAccess ? revisionMargins(results) : undefined;
  // Where an alternative came from (docs/domain.md, "Derived alternative"); open data.
  const origin = await loadAlternativeOrigin(db, context, id);
  // Nobody signs in to the demo or a visitor's copy, so its revisions are visitors'.
  const anonymous = memberContext ? "formerMember" : "visitor";
  const accessQuery =
    typeof query.access === "string" ? `?access=${encodeURIComponent(query.access)}` : "";
  // A viewer reads the team and edits nothing (ADR 0015): no controls, and the team is locked.
  const can = abilitiesOf(context, memberContext && (member?.capabilities ?? null));
  const readOnly = !can.edit;
  // Costs, the price and the period are completed on the project, by a member who edits.
  const projectHref = can.change ? `/projects/${scenario.project.id}${accessQuery}` : undefined;

  return (
    <ScenarioEditor
      scenarioId={id}
      editing={scenario.editing}
      save={saveScenario}
      readOnly={readOnly}
    >
      <AppShell
        scope="editor"
        card
        current="inside-projects"
        organization={
          <Suspense>
            <CurrentOrganization />
          </Suspense>
        }
        crumbs={<LiveScenarioCrumbs />}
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
          // The bar says what to do; the card on the right says what the scenario is (ADR 0017).
          // Always in this order: the scenario, its saving, then the actions (E-01).
          header={<ScenarioBarName alternative={origin != null} />}
          status={!readOnly && <SaveStatus signUpOpen={signUpOpen()} />}
          actions={
            readOnly ? (
              <RailToggle />
            ) : (
              <>
                <HistoryControls />
                <DecisionStatus />
                <ScenarioDuplicate send={duplicateScenario} />
                <ScenarioRevision send={saveRevision} preview={previewRevision} />
                <RailToggle />
              </>
            )
          }
          bench={<Bench day={today} />}
          team={
            <LiveScenarioTeam
              projectHref={projectHref}
              // The locked notice undoes the choice, as the decision box does (E-09).
              unchoose={
                !readOnly && (
                  <ScenarioChoice
                    scenarioId={id}
                    preview={previewScenarioChoice}
                    send={setScenarioChoice}
                    placement="notice"
                  />
                )
              }
            />
          }
          summaryFocusable={false}
          summary={
            <ScenarioCard
              organization={
                <Suspense>
                  <CurrentOrganization />
                </Suspense>
              }
              decision={
                <ScenarioDecision
                  origin={
                    origin && (
                      <AlternativeOrigin
                        origin={origin}
                        anonymous={anonymous}
                        query={accessQuery}
                      />
                    )
                  }
                  compare={
                    origin?.revision && (
                      <CompareWithOrigin
                        projectId={scenario.project.id}
                        scenarioId={id}
                        origin={origin.revision}
                        query={accessQuery}
                      />
                    )
                  }
                  choice={
                    !readOnly && (
                      <ScenarioChoice
                        scenarioId={id}
                        preview={previewScenarioChoice}
                        send={setScenarioChoice}
                      />
                    )
                  }
                />
              }
              result={<LiveScenarioSummary completeHref={projectHref && `${projectHref}#costs`} />}
              historyCount={revisions.length}
              history={
                <HistoryTimeline
                  revisions={revisions}
                  origin={origin}
                  anonymous={anonymous}
                  query={accessQuery}
                  margins={margins}
                  // An empty history starts with a revision, which copies money (ADR 0005).
                  emptyAction={
                    context.rateAccess &&
                    !readOnly && (
                      <ScenarioRevision
                        send={saveRevision}
                        preview={previewRevision}
                        variant="box"
                      />
                    )
                  }
                />
              }
            />
          }
        />
      </AppShell>
      <ScenarioAnnouncer />
    </ScenarioEditor>
  );
}
