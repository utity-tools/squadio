"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";

import { layoutTeam } from "@/lib/layout/compact-layout";
import type { RevisionView } from "@/lib/revisions/revision-view";
import { assignmentCards } from "@/lib/team-tree/cards";

import { UndrawableTeam } from "@/components/scenario/scenario-team";
import { TeamViews, TeamViewsSkeleton } from "@/components/team-views/team-views";

export type RevisionTeamProps = Pick<
  RevisionView,
  "team" | "hours" | "span" | "withoutRate" | "plannedPeriod" | "overAllocated"
>;

/**
 * A revision's team, read only, in the editor's two views, the tree and the table
 * (docs/domain.md, "Sharing a revision"): with the names, hours and over-allocation it stored.
 * Outside the editor the views edit nothing.
 */
export function RevisionTeam({
  team,
  hours,
  span,
  withoutRate,
  plannedPeriod,
  overAllocated,
}: RevisionTeamProps) {
  const t = useTranslations("RevisionPage");

  if (team.length === 0)
    return <p className="p-4 text-body text-muted-foreground">{t("emptyTeam")}</p>;
  const cards = assignmentCards(team, hours, span, { withoutRate, plannedPeriod, overAllocated });
  const layout = layoutTeam(team);
  if (!layout.ok) return <UndrawableTeam error={layout.error} cards={cards} />;
  return (
    // The views read the URL, only known at request time (Cache Components).
    <Suspense fallback={<TeamViewsSkeleton />}>
      <TeamViews
        team={team.map(({ id, reportsTo }) => ({ id, reportsTo }))}
        nodes={layout.nodes}
        cards={cards}
      />
    </Suspense>
  );
}
