import { HistoryIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { ScenarioBar } from "@/components/scenario/scenario-shell";
import { Button } from "@/components/ui/button";
import type { LoadedRevision } from "@/db/load-revision";
import { Link } from "@/i18n/navigation";

/** The bar's name, which takes the focus of a choice while the card's panel is hidden. */
export const REVISION_NAME_ID = "revision-name";

export type RevisionNameBarProps = {
  revision: Pick<LoadedRevision, "id" | "scenarioId" | "number" | "latest" | "scenario">;
  /** The name the scenario had when the revision was made. */
  scenarioName: string;
  /** The page's query, `?access=none` or empty, kept on each link. */
  query: string;
  actions?: ReactNode;
};

/**
 * The revision in the page's bar (ADR 0017, ADR 0019): the way back to its scenario, the scenario
 * and the revision's number, the page's h1, and a link to a newer revision when there is one. All
 * stay when the card's panel is hidden.
 */
export function RevisionNameBar({ revision, scenarioName, query, actions }: RevisionNameBarProps) {
  const t = useTranslations("RevisionPage");
  const projects = useTranslations("Projects");
  const revisions = useTranslations("Revisions");
  const { scenario } = revision;

  return (
    <ScenarioBar
      crumbs={[
        { label: projects("title"), href: "/projects" },
        { label: scenario.project.name, href: `/projects/${scenario.project.id}${query}` },
        { label: scenario.name, href: `/scenarios/${revision.scenarioId}${query}` },
        { label: revisions("number", { number: revision.number }) },
      ]}
      titleId={REVISION_NAME_ID}
      title={t("heading", { scenario: scenarioName, number: revision.number })}
      mark={
        revision.latest.id !== revision.id && (
          <Button asChild variant="outline" size="sm">
            <Link href={`/revisions/${revision.latest.id}${query}`}>
              <HistoryIcon aria-hidden className="text-status-warn" />
              {t("newerShort", { number: revision.latest.number })}
            </Link>
          </Button>
        )
      }
      actions={actions}
    />
  );
}
