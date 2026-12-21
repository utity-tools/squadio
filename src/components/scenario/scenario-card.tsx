"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { useDayRange } from "@/components/format/use-day-range";
import type { OpenScenario } from "@/lib/scenarios/scenario-view";

import { EditorTabPanels } from "./editor-tabs";
import { useScenarioView } from "./scenario-editor";
import { ScenarioBar } from "./scenario-shell";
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
 * the scenario's terms are, then its decision box, which says where it stands, why, and its choice,
 * and, in tabs, its result, its history and its details; narrow, the team too (`EditorTabs`). The bar above names the scenario and leads
 * to its project: the card repeats neither (ADR 0019).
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
      <div
        id="scenario-card"
        role="group"
        aria-label={scenario.name}
        className="flex flex-col gap-2"
      >
        {/* The editor's frame does not name the organization. */}
        {organization && <div className="flex min-w-0 items-center text-small">{organization}</div>}
        <p className="text-small text-muted-foreground">{terms}</p>
        <div className="mt-2">{decision}</div>
      </div>

      <EditorTabPanels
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
 * The scenario's bar: the way back to its project, its name, the page's h1, and its state's chip
 * (E-01). The name and state follow the editor. It stays when the card's panel is hidden.
 */
export function ScenarioNameBar({
  alternative = false,
  query = "",
  status,
  actions,
}: {
  alternative?: boolean;
  /** The page's own query, such as the view without rate access, which the way back keeps. */
  query?: string;
  /** Its saving. */
  status?: ReactNode;
  actions?: ReactNode;
}) {
  const t = useTranslations("Projects");
  const { project, scenario } = useScenarioView();
  return (
    <ScenarioBar
      crumbs={[
        { label: t("title"), href: "/projects" },
        { label: project.name, href: `/projects/${project.id}${query}` },
        { label: scenario.name },
      ]}
      title={scenario.name}
      mark={<ScenarioStateChip chosen={scenario.chosen} alternative={alternative} />}
      status={status}
      actions={actions}
    />
  );
}
