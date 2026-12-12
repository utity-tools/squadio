"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";

import { useDayRange } from "@/components/format/use-day-range";
import { LineTabs } from "@/components/ui/line-tabs";
import { Link } from "@/i18n/navigation";
import type { OpenScenario } from "@/lib/scenarios/scenario-view";

import { useScenarioView } from "./scenario-editor";
import { ScenarioStateChip } from "./scenario-state-chip";

type Slots = {
  /** The organization, as the app's switcher or the demo's name: it reads the request. */
  organization?: ReactNode;
  /** Where the scenario stands and its choice: the decision box (ADR 0017, 2026-12-03). */
  decision: ReactNode;
  /** The result, the tab it opens on. */
  result: ReactNode;
  /** The scenario's revisions. */
  history: ReactNode;
  /** How many revisions it has, counted on the tab (E-02); none is not counted. */
  historyCount?: number;
};

export type ScenarioCardViewProps = Slots & Pick<OpenScenario, "project" | "scenario" | "span">;

/**
 * The scenario's card, at the top of the right panel (ADR 0017), as a pull request's header: what
 * the scenario is — its name, its project and terms — then its decision box, which says where it
 * stands, why, and its choice, and, in tabs, its result, its history and its details.
 */
export function ScenarioCardView({
  project,
  scenario,
  span,
  organization,
  decision,
  result,
  history,
  historyCount,
}: ScenarioCardViewProps) {
  const t = useTranslations("ScenarioCard");
  const header = useTranslations("ScenarioHeader");
  const dayRange = useDayRange();
  const pricing = header(`pricingModels.${project.pricingModel}`);
  const terms = span ? `${pricing} · ${dayRange(span.start, span.end)}` : pricing;
  const nameId = useId();
  const details = (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-body">
      <dt className="text-muted-foreground">{t("project")}</dt>
      <dd>{project.name}</dd>
      <dt className="text-muted-foreground">{header("pricingModel")}</dt>
      <dd>{pricing}</dd>
      {span && (
        <>
          <dt className="text-muted-foreground">{header("span")}</dt>
          <dd>
            {dayRange(span.start, span.end)}
            <span className="text-muted-foreground">
              {" · "}
              {header("workingDays", { count: span.workingDays })}
            </span>
          </dd>
        </>
      )}
    </dl>
  );

  return (
    <div className="flex flex-col gap-6">
      {/* A group named after the scenario. */}
      <div id="scenario-card" role="group" aria-labelledby={nameId} className="flex flex-col gap-2">
        {/* Below lg the top bar names the organization. */}
        {organization && (
          <div className="flex min-w-0 items-center text-small max-lg:hidden">{organization}</div>
        )}
        <Link
          href={`/projects/${project.id}`}
          className="tap-area w-fit text-small text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          {project.name}
        </Link>
        {/* Not a heading: the bar's name is the page's h1, and stays when the panel is hidden. */}
        <p id={nameId} className="font-heading text-page/tight font-semibold wrap-anywhere">
          {scenario.name}
        </p>
        <p className="text-small text-muted-foreground">{terms}</p>
        <div className="mt-2">{decision}</div>
      </div>

      <LineTabs
        label={t("tabsLabel")}
        tabs={[
          { value: "result", name: t("result"), content: result },
          {
            value: "history",
            name: t("history"),
            count: historyCount || undefined,
            content: history,
          },
          { value: "details", name: t("details"), content: details },
        ]}
      />
    </div>
  );
}

/** The card as the store has it: its name and state follow the editor. */
export function ScenarioCard(slots: Slots) {
  const { project, scenario, span } = useScenarioView();
  return <ScenarioCardView project={project} scenario={scenario} span={span} {...slots} />;
}

/**
 * The scenario's name in the bar, the page's h1: who the actions are about, with its state's chip
 * beside it (E-01). It is first in the page and always shown, even when the card's panel is hidden.
 */
export function ScenarioBarName({ alternative = false }: { alternative?: boolean }) {
  const { scenario } = useScenarioView();
  return (
    <div className="flex min-w-0 items-center gap-2">
      <h1 className="truncate text-heading font-semibold">{scenario.name}</h1>
      <ScenarioStateChip chosen={scenario.chosen} alternative={alternative} />
    </div>
  );
}
