import { GitBranchIcon, HistoryIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Chip } from "@/components/ui/chip";
import type { AlternativeOrigin } from "@/db/load-alternative-origin";
import type { RevisionLine } from "@/db/load-revisions";

import type { AnonymousAuthor } from "./revision-meta";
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
};

/**
 * The scenario's history as a timeline, newest on top, as a pull request's (ADR 0017): each
 * revision with who made it, why and when, the one chosen in the brand's colour, and, at the
 * start, where an alternative came from. Built from what is stored: who chose an older revision,
 * and when, is not (docs/domain.md, "Choosing a revision"). Open data. The card above also
 * names an alternative's origin: there it says what the scenario is, here when it began.
 */
export function HistoryTimeline({
  revisions,
  origin = null,
  anonymous,
  query = "",
  current,
}: HistoryTimelineProps) {
  const t = useTranslations("History");
  const names = useTranslations("Revisions");
  const who = (author: string | null) => author ?? names(`anonymous.${anonymous}`);
  const steps: TimelineStep[] = revisions.map((revision, index) => ({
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
  }));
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

  if (steps.length === 0) {
    return (
      <div className="flex gap-3 text-body">
        <span className="grid size-7 shrink-0 place-items-center rounded-full border border-dashed text-muted-foreground">
          <HistoryIcon aria-hidden className="size-3.5" />
        </span>
        <div className="flex flex-col gap-0.5 pt-1">
          <p className="font-medium">{t("empty")}</p>
          <p className="text-muted-foreground">{t("emptyHint")}</p>
        </div>
      </div>
    );
  }

  return <Timeline steps={steps} label={t("title")} />;
}
