import { HistoryIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import type { LoadedRevision } from "@/db/load-revision";
import { Link } from "@/i18n/navigation";

/** The bar's name, which takes the focus of a choice while the card's panel is hidden. */
export const REVISION_NAME_ID = "revision-name";

export type RevisionBarNameProps = {
  revision: Pick<LoadedRevision, "id" | "number" | "latest">;
  /** The name the scenario had when the revision was made. */
  scenarioName: string;
  /** The page's query, `?access=none` or empty, kept on the link. */
  query: string;
};

/**
 * The revision in the page's bar (ADR 0017): the scenario and the revision's number, the page's h1,
 * and a link to a newer revision when there is one. Both stay when the card's panel is hidden.
 */
export function RevisionBarName({ revision, scenarioName, query }: RevisionBarNameProps) {
  const t = useTranslations("RevisionPage");

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
      <h1
        id={REVISION_NAME_ID}
        tabIndex={-1}
        className="rounded-sm text-[15px] font-semibold tracking-tight wrap-anywhere"
      >
        {t("heading", { scenario: scenarioName, number: revision.number })}
      </h1>
      {revision.latest.id !== revision.id && (
        <Button asChild variant="outline" size="sm">
          <Link href={`/revisions/${revision.latest.id}${query}`}>
            <HistoryIcon aria-hidden className="text-status-warn" />
            {t("newerShort", { number: revision.latest.number })}
          </Link>
        </Button>
      )}
    </div>
  );
}
