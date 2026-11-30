import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { useDayRange } from "@/components/format/use-day-range";
import { useSummaryFormat } from "@/components/summary/summary-format";
import { Chip } from "@/components/ui/chip";
import type { PortfolioProject } from "@/lib/portfolio/portfolio";

// The project page's header (board 06); its scenarios are project-scenarios.tsx and «Categorías y
// costes» category-costs.tsx. The planned period and the description hold no money, so everyone who
// sees the project sees them (docs/domain.md, "Planned period").

type ProjectHeaderProps = {
  project: PortfolioProject;
  /** «Editar proyecto», for a signed-in member with rate access only. */
  action?: ReactNode;
};

/**
 * The project's name, client, pricing model, planned period and description and, with rate access
 * only, its price or cap.
 */
export function ProjectHeader({ project, action }: ProjectHeaderProps) {
  const t = useTranslations("Project");
  const header = useTranslations("ScenarioHeader");
  const summary = useTranslations("Summary");
  const { euros } = useSummaryFormat();
  const dayRange = useDayRange();
  const fixed = project.pricingModel === "fixed";

  const price = (cents: number | null) => {
    if (cents !== null) return fixed ? euros(cents) : t("capValue", { amount: euros(cents) });
    return fixed ? <Chip tone="pending">{summary("missing.price")}</Chip> : t("noCap");
  };

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="text-[26px] font-semibold tracking-tight wrap-anywhere">{project.name}</h1>
        <dl className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <dt className="sr-only">{t("client")}</dt>
            <dd>{project.client}</dd>
          </div>
          <div className="flex items-center gap-2">
            <span aria-hidden>·</span>
            <dt className="sr-only">{t("pricingModel")}</dt>
            <dd>
              <Chip>{header(`pricingModels.${project.pricingModel}`)}</Chip>
            </dd>
          </div>
          {project.price && (
            <div className="flex items-center gap-2">
              <span aria-hidden>·</span>
              <dt className="sr-only">{fixed ? t("price") : t("cap")}</dt>
              <dd className="tabular-nums">{price(project.price.cents)}</dd>
            </div>
          )}
          {project.plannedPeriod && (
            <div className="flex items-center gap-2">
              <span aria-hidden>·</span>
              <dt className="sr-only">{t("plannedPeriod")}</dt>
              <dd className="whitespace-nowrap">
                {dayRange(project.plannedPeriod.start, project.plannedPeriod.end)}
              </dd>
            </div>
          )}
        </dl>
        {project.description && (
          <p className="max-w-prose text-sm wrap-anywhere whitespace-pre-line">
            {project.description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
