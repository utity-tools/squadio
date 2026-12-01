import { useTranslations } from "next-intl";

import { Breadcrumbs } from "@/components/shell/breadcrumbs";
import type { OpenScenario } from "@/lib/scenarios/scenario-view";

export type ScenarioHeaderProps = Pick<OpenScenario, "project" | "scenario" | "span">;

/**
 * The editor's trail: Proyectos, the project and the scenario. Only the bar below lg shows it, as
 * the way back to the project; from lg the scenario's card holds it.
 */
export function ScenarioCrumbs({
  project,
  scenario,
}: Pick<ScenarioHeaderProps, "project" | "scenario">) {
  const t = useTranslations("Projects");

  return (
    <Breadcrumbs
      items={[
        { label: t("title"), href: "/projects" },
        { label: project.name, href: `/projects/${project.id}` },
        { label: scenario.name },
      ]}
    />
  );
}
