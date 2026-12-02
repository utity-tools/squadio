import { GitBranchIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import type { AnonymousAuthor } from "@/components/revisions/revision-meta";
import {
  Timeline,
  type TimelineStep,
  revisionDot,
  strong,
  timelineLink,
} from "@/components/revisions/timeline";
import { Chip } from "@/components/ui/chip";
import { CardPanel } from "@/components/ui/panel";
import type { ProjectActivity as Activity } from "@/db/load-project-activity";

type ProjectActivityProps = {
  activity: Pick<Activity, "events" | "more">;
  anonymous: AnonymousAuthor;
  /** The page's query, `?access=none` or empty, kept on each link. */
  query?: string;
};

/**
 * What happened on the project, newest on top, as a scenario's history but naming the scenario
 * (docs/domain.md, "The project page"), in a card with a head (I-07). Built from what is stored;
 * open data.
 */
export function ProjectActivity({ activity, anonymous, query = "" }: ProjectActivityProps) {
  const t = useTranslations("Project.activity");
  const history = useTranslations("History");
  const names = useTranslations("Revisions");
  const who = (author: string | null) => author ?? names(`anonymous.${anonymous}`);

  const steps = activity.events.map((event): TimelineStep => {
    if (event.kind === "origin") {
      const { scenario, author } = event.origin;
      return {
        key: `origin-${scenario.id}`,
        icon: GitBranchIcon,
        tone: "alternative",
        at: event.at,
        text: t.rich("origin", {
          author: who(author),
          name: scenario.name,
          who: strong,
          scenario: timelineLink(`/scenarios/${scenario.id}${query}`),
        }),
      };
    }
    const { id, scenario, author, number, reason, chosen } = event.revision;
    return {
      key: id,
      ...revisionDot({ chosen, reason }),
      at: event.at,
      text: t.rich(`reason.${reason}`, {
        author: who(author),
        number,
        name: scenario.name,
        who: strong,
        link: timelineLink(`/revisions/${id}${query}`),
        scenario: timelineLink(`/scenarios/${scenario.id}${query}`),
      }),
      tags: chosen && <Chip tone="chosen">{history("chosenNow")}</Chip>,
    };
  });

  // I-07: a card with a head, the timeline in its body.
  return (
    <CardPanel title={t("title")} className="wrap-anywhere">
      <div className="flex flex-col gap-3 p-4">
        {steps.length === 0 ? (
          <div className="flex flex-col gap-0.5 text-body">
            <p className="font-medium">{t("empty")}</p>
            <p className="text-muted-foreground">{t("emptyHint")}</p>
          </div>
        ) : (
          <Timeline steps={steps} label={t("title")} />
        )}
        {activity.more && <p className="text-small text-muted-foreground">{t("more")}</p>}
      </div>
    </CardPanel>
  );
}
