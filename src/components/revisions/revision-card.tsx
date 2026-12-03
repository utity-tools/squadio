import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { LineTabs } from "@/components/ui/line-tabs";
import type { LoadedRevision } from "@/db/load-revision";
import { Link } from "@/i18n/navigation";

import { type AnonymousAuthor, RevisionMeta } from "./revision-meta";

export type RevisionCardProps = {
  revision: Pick<
    LoadedRevision,
    | "id"
    | "scenarioId"
    | "number"
    | "madeAt"
    | "reason"
    | "author"
    | "latest"
    | "chosen"
    | "scenario"
  >;
  anonymous: AnonymousAuthor;
  /** The page's query, `?access=none` or empty, kept on each link. */
  query: string;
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
 * "Sharing a revision"): its project and scenario, its number, who made it, when and why, then its
 * decision box, which says whether it is the chosen one or links to a newer or another chosen
 * revision, never what changed. Then its result and the scenario's history, in tabs. Open data
 * but the result: it shows with or without rate access.
 */
export function RevisionCard({
  revision,
  anonymous,
  query,
  organization,
  decision,
  result,
  history,
}: RevisionCardProps) {
  const t = useTranslations("RevisionPage");
  const card = useTranslations("ScenarioCard");
  const revisions = useTranslations("Revisions");
  const { scenario } = revision;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        {/* Below lg the top bar names the organization. */}
        {organization && (
          <div className="flex min-w-0 items-center text-small max-lg:hidden">{organization}</div>
        )}
        <p className="flex flex-wrap items-center gap-1 text-small wrap-anywhere text-muted-foreground">
          <PlaceLink href={`/projects/${scenario.project.id}${query}`}>
            {scenario.project.name}
          </PlaceLink>
          <span aria-hidden>›</span>
          <PlaceLink href={`/scenarios/${revision.scenarioId}${query}`}>{scenario.name}</PlaceLink>
        </p>
        {/* Not a heading: the bar's name is the page's h1, and stays when the panel is hidden. */}
        <p className="font-heading text-page/tight font-semibold">
          {revisions("number", { number: revision.number })}
        </p>
        <RevisionMeta
          data-testid="revision-meta"
          revision={revision}
          anonymous={anonymous}
          className="text-small text-muted-foreground"
        />
        <div className="mt-2">{decision}</div>
      </div>
      <LineTabs
        label={t("tabsLabel")}
        tabs={[
          { value: "result", name: card("result"), content: result },
          { value: "history", name: card("history"), content: history },
        ]}
      />
    </div>
  );
}

/** A step of where the revision is, its project or its scenario. */
function PlaceLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="underline-offset-2 hover:text-foreground hover:underline">
      {children}
    </Link>
  );
}
