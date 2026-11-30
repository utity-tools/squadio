import { CircleCheckIcon, HistoryIcon, LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { CardTabs } from "@/components/scenario/card-tabs";
import { Chip } from "@/components/ui/chip";
import type { LoadedRevision } from "@/db/load-revision";
import { Link } from "@/i18n/navigation";

import { type AnonymousAuthor, RevisionMeta } from "./revision-meta";

/** The chip that says a revision is the chosen one, which choosing it moves the focus to. */
export const CHOSEN_CHIP_ID = "revision-chosen";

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
  /** The result, the tab it opens on. */
  result: ReactNode;
  /** The scenario's revisions. */
  history: ReactNode;
};

/**
 * A revision's card, at the top of the right panel, as the scenario's (ADR 0017; docs/domain.md,
 * "Sharing a revision"): its project and scenario, its number, whether it is the chosen one, who
 * made it, when and why, and, when the scenario has a newer or another chosen revision, a link to
 * it, never what changed. Then its result and the scenario's history, in tabs. Open data but the
 * result: it shows with or without rate access.
 */
export function RevisionCard({
  revision,
  anonymous,
  query,
  organization,
  result,
  history,
}: RevisionCardProps) {
  const t = useTranslations("RevisionPage");
  const card = useTranslations("ScenarioCard");
  const revisions = useTranslations("Revisions");
  const { scenario, latest, chosen } = revision;
  const isChosen = chosen?.id === revision.id;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        {/* Below lg the top bar names the organization. */}
        {organization && (
          <div className="flex min-w-0 items-center text-[13px] max-lg:hidden">{organization}</div>
        )}
        <p className="flex flex-wrap items-center gap-1 text-[13px] wrap-anywhere text-muted-foreground">
          <PlaceLink href={`/projects/${scenario.project.id}${query}`}>
            {scenario.project.name}
          </PlaceLink>
          <span aria-hidden>›</span>
          <PlaceLink href={`/scenarios/${revision.scenarioId}${query}`}>{scenario.name}</PlaceLink>
        </p>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {/* Not a heading: the bar's name is the page's h1, and stays when the panel is hidden. */}
          <p className="font-heading text-2xl/tight font-semibold tracking-[-0.02em]">
            {revisions("number", { number: revision.number })}
          </p>
          {isChosen && (
            // The focus lands here once «Elegir esta revisión» has chosen it.
            <Chip id={CHOSEN_CHIP_ID} tone="chosen" tabIndex={-1}>
              <CircleCheckIcon aria-hidden />
              {t("chosen")}
            </Chip>
          )}
        </div>
        <RevisionMeta
          data-testid="revision-meta"
          revision={revision}
          anonymous={anonymous}
          className="text-[13px] text-muted-foreground"
        />
        <p className="flex items-start gap-1.5 text-[13px] text-muted-foreground">
          <LockIcon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <span>{t("readOnly")}</span>
        </p>
        {latest.id !== revision.id && (
          <div role="note" className="flex items-start gap-1.5 text-[13px]">
            <HistoryIcon aria-hidden className="mt-0.5 size-3.5 shrink-0 text-status-warn" />
            <p>
              {t("newer")}{" "}
              <Link
                href={`/revisions/${latest.id}${query}`}
                className="font-medium underline underline-offset-4"
              >
                {t("latest", { number: latest.number })}
              </Link>
            </p>
          </div>
        )}
        {chosen && !isChosen && (
          <div className="flex items-start gap-1.5 text-[13px]">
            <CircleCheckIcon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <p>
              {t("chosenOther", { number: chosen.number })}{" "}
              <Link
                href={`/revisions/${chosen.id}${query}`}
                className="font-medium underline underline-offset-4"
              >
                {t("latest", { number: chosen.number })}
              </Link>
            </p>
          </div>
        )}
      </div>
      <CardTabs
        label={t("tabsLabel")}
        tabs={[
          { value: "result", label: card("result"), content: result },
          { value: "history", label: card("history"), content: history },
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
