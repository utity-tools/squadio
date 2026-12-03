import { GitCompareArrowsIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export type CompareWithOriginProps = {
  projectId: string;
  /** The alternative's own id. */
  scenarioId: string;
  /** The scenario whose revision the alternative came from, with the name it has today. */
  origin: { scenarioId: string; scenarioName: string };
  /** The page's query, `?access=none` or empty, kept on the comparison's link. */
  query?: string;
};

const hidden = (chunks: ReactNode) => <span className="sr-only">{chunks}</span>;

/**
 * «Comparar» in an alternative's decision box (ADR 0017, 2026-12-03; the design system's I-08):
 * opens the comparison with the scenario whose revision it came from, which leads as the baseline
 * unless the other one is chosen (docs/domain.md, "Comparing scenarios").
 */
export function CompareWithOrigin({
  projectId,
  scenarioId,
  origin,
  query = "",
}: CompareWithOriginProps) {
  const t = useTranslations("ScenarioDecision");
  const access = query.startsWith("?") ? `&${query.slice(1)}` : "";
  return (
    <Link
      href={`/projects/${projectId}/compare?s=${origin.scenarioId}&s=${scenarioId}${access}`}
      className={buttonVariants({ variant: "outline", size: "sm" })}
    >
      <GitCompareArrowsIcon aria-hidden />
      {t.rich("compare", { scenario: origin.scenarioName, hidden })}
    </Link>
  );
}
