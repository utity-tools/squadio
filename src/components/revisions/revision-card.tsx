import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { EditorTabPanels } from "@/components/scenario/editor-tabs";
import type { LoadedRevision } from "@/db/load-revision";

import { type AnonymousAuthor, RevisionMeta } from "./revision-meta";

export type RevisionCardProps = {
  revision: Pick<LoadedRevision, "madeAt" | "reason" | "author">;
  anonymous: AnonymousAuthor;
  /** The organization, as the app's switcher or the demo's name: it reads the request. */
  organization?: ReactNode;
  /** Where the revision stands and its choice: the decision box (ADR 0017, 2026-12-03). */
  decision: ReactNode;
  /** The result, the tab it opens on. */
  result: ReactNode;
  /** The scenario's revisions. */
  history: ReactNode;
};

/**
 * A revision's card, at the top of the right panel, as the scenario's (ADR 0017; docs/domain.md,
 * "Sharing a revision"): who made it, when and why, then its
 * decision box, which says whether it is the chosen one or links to a newer or another chosen
 * revision, never what changed. Then its result and the scenario's history, in tabs; narrow, the team too (`EditorTabs`). Open data
 * but the result: it shows with or without rate access. The bar above names the revision and leads
 * to its scenario: the card repeats neither (ADR 0019).
 */
export function RevisionCard({
  revision,
  anonymous,
  organization,
  decision,
  result,
  history,
}: RevisionCardProps) {
  const t = useTranslations("RevisionPage");
  const card = useTranslations("ScenarioCard");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        {/* The editor's frame does not name the organization. */}
        {organization && <div className="flex min-w-0 items-center text-small">{organization}</div>}
        <RevisionMeta
          data-testid="revision-meta"
          revision={revision}
          anonymous={anonymous}
          className="text-small text-muted-foreground"
        />
        <div className="mt-2">{decision}</div>
      </div>
      <EditorTabPanels
        label={t("tabsLabel")}
        tabs={[
          { value: "result", name: card("result"), content: result },
          { value: "history", name: card("history"), content: history },
        ]}
      />
    </div>
  );
}
