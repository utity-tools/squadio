import { TriangleAlertIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, Suspense } from "react";

import type { TeamAssignment } from "@/lib/scenarios/scenario-view";
import { type LayoutError, layoutTeam } from "@/lib/layout/compact-layout";
import type { OverAllocatedWeek } from "@/lib/load/over-allocation";
import type { PlannedPeriod } from "@/lib/projects/project-details";
import type { ProjectSpan } from "@/lib/scenarios/project-span";
import { teamNotices } from "@/lib/scenarios/team-notices";
import type { SummaryWarning } from "@/lib/summary/summary";
import { type AssignmentCard, assignmentCards } from "@/lib/team-tree/cards";
import { cn } from "@/lib/utils";

import { AddToTeamButton } from "@/components/team-editing/add-to-team-button";
import { StartFromExampleButton } from "@/components/team-editing/start-from-example-button";
import { useDragState } from "@/components/team-drag/team-drag";
import { useTeamEditing } from "@/components/team-editing/team-editing";
import { useWideScreen } from "@/components/team-views/use-wide-screen";
import { TeamNotices } from "@/components/team-views/team-notices";
import { TeamViews, TeamViewsSkeleton } from "@/components/team-views/team-views";
import { StatePanel } from "@/components/ui/state-panel";

export type ScenarioTeamProps = {
  team: TeamAssignment[];
  /** Each assignment's hours, from the engine: open to everyone (ADR 0005). */
  hours: { id: string; nominalHours: number; effectiveHours: number }[];
  span: ProjectSpan | null;
  /** The categories without a rate, marked on their nodes. Only with rate access (ADR 0005). */
  withoutRate?: ReadonlySet<string>;
  /**
   * A chosen scenario's team is locked, and shows its chosen revision's. A viewer's is locked too
   * (ADR 0015).
   */
  locked?: "revision" | "viewer";
  /** The project's: what falls outside it is flagged on the team, never refused. */
  plannedPeriod?: PlannedPeriod | null;
  /** The over-allocated weeks of each assignment, flagged on the team, never refused (rule c). */
  overAllocated?: ReadonlyMap<string, OverAllocatedWeek[]>;
  /** The ledger's warnings, listed with the team's notices. Only with rate access (ADR 0005). */
  warnings?: readonly SummaryWarning[];
  /** Where a missing cost, price or period is completed: only for a member who edits them (Q6). */
  projectHref?: string;
  /** Unchooses the scenario from the locked notice. */
  unchoose?: ReactNode;
};

/**
 * The team region of the scenario page: an empty state without assignments, an alert naming the
 * assignments the layout cannot draw, or else the tree and table views of the canvas brief, with
 * the team's notices over each (E-09). The cards and the layout are computed once, here, for both
 * views.
 */
export function ScenarioTeam({
  team,
  hours,
  span,
  withoutRate,
  locked,
  plannedPeriod = null,
  overAllocated,
  warnings = [],
  projectHref,
  unchoose,
}: ScenarioTeamProps) {
  const notices = teamNotices({
    team,
    plannedPeriod,
    overAllocated: overAllocated ?? new Map(),
    warnings,
    locked: locked ?? null,
  });
  // Without the views, nothing to show: the notices only say what to complete or undo.
  const listed = <TeamNotices notices={notices} projectHref={projectHref} unchoose={unchoose} />;
  if (team.length === 0)
    return (
      <div className="flex h-full flex-col">
        {notices.length > 0 && <div className="px-4 py-2">{listed}</div>}
        <EmptyTeam />
      </div>
    );
  const cards = assignmentCards(team, hours, span, {
    withoutRate,
    plannedPeriod,
    overAllocated,
  });
  const layout = layoutTeam(team);
  if (!layout.ok)
    return (
      <>
        {notices.length > 0 && <div className="px-4 pt-4">{listed}</div>}
        <UndrawableTeam error={layout.error} cards={cards} />
      </>
    );
  return (
    // The views read the URL, only known at request time (Cache Components).
    // The notices show at once: they do not wait for the URL.
    <Suspense
      fallback={
        <TeamViewsSkeleton notices={notices} projectHref={projectHref} unchoose={unchoose} />
      }
    >
      <TeamViews
        team={team.map(({ id, reportsTo }) => ({ id, reportsTo }))}
        nodes={layout.nodes}
        cards={cards}
        notices={notices}
        projectHref={projectHref}
        unchoose={unchoose}
      />
    </Suspense>
  );
}

function EmptyTeam() {
  const t = useTranslations("TeamTree.empty");
  const tEditing = useTranslations("TeamEditing");
  // Mobile is read-only, as in the views.
  const wide = useWideScreen();
  const teamEditing = useTeamEditing();
  const editing = wide === true ? teamEditing : null;
  const { over } = useDragState();

  return (
    <div
      // The first drop target (canvas brief, "Empty scenario").
      data-drop-root={editing ? "" : undefined}
      className={cn(
        "flex h-full min-h-96 items-center justify-center p-8",
        over?.kind === "canvas" && "outline-2 -outline-offset-2 outline-primary",
      )}
    >
      <div data-slot="empty-team" className="w-full max-w-[23.75rem]">
        <StatePanel
          scene="team"
          level={2}
          title={t("title")}
          text={editing ? tEditing("emptyDescription") : t("description")}
          actions={
            editing && (
              <>
                <AddToTeamButton editing={editing} takesTopFocus />
                <StartFromExampleButton editing={editing} />
              </>
            )
          }
        />
      </div>
    </div>
  );
}

export function UndrawableTeam({ error, cards }: { error: LayoutError; cards: AssignmentCard[] }) {
  const t = useTranslations("TeamTree");
  const format = useFormatter();
  const name = (id: string) => {
    const card = cards.find((candidate) => candidate.id === id);
    if (!card) return id;
    return t("layoutError.assignment", { title: card.title, person: card.person ?? t("openRole") });
  };
  const detail =
    error.kind === "cycle"
      ? t("layoutError.cycle", { names: format.list(error.assignmentIds.map(name)) })
      : t(`layoutError.${error.kind}`, { name: name(error.assignmentId) });

  return (
    <div className="p-4">
      <div
        role="alert"
        className="flex max-w-prose gap-3 rounded-lg border border-status-warn bg-background p-4"
      >
        <TriangleAlertIcon aria-hidden className="size-5 shrink-0 text-status-warn" />
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">{t("layoutError.title")}</h2>
          <p className="text-body">{detail}</p>
        </div>
      </div>
    </div>
  );
}
