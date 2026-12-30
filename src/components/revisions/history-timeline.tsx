import { GitBranchIcon, HistoryIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Chip } from "@/components/ui/chip";
import { DecisionBox } from "@/components/ui/decision-box";
import type { AlternativeOrigin } from "@/db/load-alternative-origin";
import type { RevisionLine } from "@/db/load-revisions";
import type { RevisionMargin } from "@/lib/revisions/revision-margins";

import { HISTORY_ID } from "./history-id";
import type { AnonymousAuthor } from "./revision-meta";
import { RevisionFigures, type RowChoice } from "./revision-figures";
import { Timeline, type TimelineStep, revisionDot, strong, timelineLink } from "./timeline";

export type HistoryTimelineProps = {
  /** Newest first, as loaded. */
  revisions: readonly RevisionLine[];
  /** Where the scenario came from, when it is an alternative. */
  origin?: AlternativeOrigin | null;
  anonymous: AnonymousAuthor;
  /** The page's query, `?access=none` or empty, kept on each link. */
  query?: string;
  /** The revision whose page shows the timeline, marked as this one. */
  current?: string;
  /** Each revision's figures, by id: given only with rate access (ADR 0005). */
  margins?: ReadonlyMap<string, RevisionMargin>;
  /** «Elegir» on each other revision not chosen, where the page offers it (a revision's page). */
  choose?: RowChoice;
  /** What starts the history, where the page offers it: «Guardar revisión» in the editor. */
  emptyAction?: ReactNode;
  /** The list's id, which takes the focus once the first revision is saved: one per page. */
  id?: string;
};

/**
 * The scenario's history as a timeline, newest on top, as a pull request's (ADR 0017): each
 * revision with who made it, why and when, the one chosen in the brand's colour, and, at the
 * start, where an alternative came from. Built from what is stored: who chose an older revision,
 * and when, is not (docs/domain.md, "Choosing a revision"). Open data. The card above also
 * names an alternative's origin: there it says what the scenario is, here when it began. With
 * rate access each revision shows its stored net margin and its difference from the one before
 * (docs/domain.md, "A scenario's revisions, side by side", and the design system's D-07).
 */
export function HistoryTimeline({
  revisions,
  origin = null,
  anonymous,
  query = "",
  current,
  margins,
  choose,
  emptyAction,
  id = HISTORY_ID,
}: HistoryTimelineProps) {
  const t = useTranslations("History");
  const names = useTranslations("Revisions");
  const who = (author: string | null) => author ?? names(`anonymous.${anonymous}`);
  const steps: TimelineStep[] = revisions.map((revision, index) => {
    const margin = margins?.get(revision.id);
    return {
      key: revision.id,
      ...revisionDot(revision),
      at: revision.madeAt,
      text: t.rich(`reason.${revision.reason}`, {
        author: who(revision.author),
        number: revision.number,
        who: strong,
        link: timelineLink(`/revisions/${revision.id}${query}`, revision.id === current),
      }),
      tags: (
        <>
          {revision.id === current && <Chip tone="draft">{t("current")}</Chip>}
          {index === 0 && <Chip tone="muted">{t("latest")}</Chip>}
          {revision.chosen && <Chip tone="chosen">{t("chosenNow")}</Chip>}
        </>
      ),
      detail: margin && (
        <RevisionFigures
          revisionId={revision.id}
          number={revision.number}
          chosen={revision.chosen}
          margin={margin}
          // The page's own revision is offered it in its decision box.
          choose={revision.id === current ? undefined : choose}
        />
      ),
    };
  });
  if (origin) {
    steps.push({
      key: "origin",
      icon: GitBranchIcon,
      tone: "alternative",
      at: origin.derivedAt,
      text: origin.revision
        ? t.rich("origin", {
            author: who(origin.author),
            number: origin.revision.number,
            scenario: origin.revision.scenarioName,
            who: strong,
            link: timelineLink(`/revisions/${origin.revision.id}${query}`),
          })
        : t.rich("originDeleted", { author: who(origin.author), who: strong }),
    });
  }

  if (steps.length === 0 && emptyAction) {
    return (
      <DecisionBox tone="draft" title={t("empty")} detail={t("emptyHint")} actions={emptyAction} />
    );
  }

  if (steps.length === 0) {
    return (
      <div className="flex gap-3 text-body">
        <span className="grid size-7 shrink-0 place-items-center rounded-full border border-dashed text-muted-foreground">
          <HistoryIcon aria-hidden className="size-4" />
        </span>
        <div className="flex flex-col gap-0.5 pt-1">
          <p className="font-medium">{t("empty")}</p>
          <p className="text-muted-foreground">{t("emptyHint")}</p>
        </div>
      </div>
    );
  }

  return <Timeline steps={steps} label={t("title")} id={id} />;
}
