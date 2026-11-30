import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { type FirstStep, chooseTarget, firstSteps } from "@/lib/portfolio/first-steps";
import type { Portfolio } from "@/lib/portfolio/portfolio";
import { cn } from "@/lib/utils";

/** «Nuevo proyecto», for those who may create one: the main action, and outlined and small. */
export type NewProjectButtons = { next: ReactNode; later: ReactNode };

type FirstStepsProps = { portfolio: Portfolio; newProject: NewProjectButtons };

/**
 * «Primeros pasos» (ADR 0017, GitHub's quick setup; docs/domain.md, "First steps"): the four steps
 * with the import's dots, those done ticked and only the next one's action primary. The others
 * keep theirs, since the order is advice, not a rule. Nothing once all are done.
 */
export function FirstSteps({ portfolio, newProject }: FirstStepsProps) {
  const t = useTranslations("Dashboard.steps");
  const titleId = useId();
  const steps = firstSteps(portfolio);
  const done = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done)?.key;
  if (!next) return null;

  return (
    <section aria-labelledby={titleId} className="max-w-3xl overflow-hidden rounded-[12px] border">
      <div className="flex flex-col gap-2 border-b bg-muted/50 px-4 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id={titleId} className="font-semibold">
            {t("title")}
          </h2>
          <span className="text-small whitespace-nowrap text-muted-foreground tabular-nums">
            {t("progress", { done, total: steps.length })}
          </span>
        </div>
        <p className="text-small text-muted-foreground">{t("intro")}</p>
        <span aria-hidden className="h-1 overflow-hidden rounded-full bg-muted">
          <span
            className="block h-full rounded-full bg-brand"
            style={{ width: `${(done / steps.length) * 100}%` }}
          />
        </span>
      </div>
      <ol className="divide-y">
        {steps.map((step, index) => (
          <Step key={step.key} step={step} number={index + 1} isNext={step.key === next}>
            <StepActions
              step={step.key}
              isNext={step.key === next}
              portfolio={portfolio}
              newProject={newProject}
            />
          </Step>
        ))}
      </ol>
    </section>
  );
}

function Step({
  step,
  number,
  isNext,
  children,
}: {
  step: FirstStep;
  number: number;
  isNext: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("Dashboard.steps");
  return (
    <li
      aria-current={isNext ? "step" : undefined}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
    >
      <span
        aria-hidden
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full border text-caption",
          isNext && "border-transparent bg-brand-solid text-brand-solid-foreground",
        )}
      >
        {step.done ? <CheckIcon className="size-3.5" /> : number}
      </span>
      <div className="flex min-w-0 flex-1 basis-60 flex-col">
        <span
          className={cn(
            "font-medium",
            step.done && "text-muted-foreground",
            isNext && "font-semibold",
          )}
        >
          {t(`${step.key}.title`)}
          {step.done && <span className="sr-only"> · {t("done")}</span>}
        </span>
        {!step.done && (
          <span className="text-small text-muted-foreground">{t(`${step.key}.description`)}</span>
        )}
      </div>
      {!step.done && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </li>
  );
}

function StepActions({
  step,
  isNext,
  portfolio,
  newProject,
}: {
  step: FirstStep["key"];
  isNext: boolean;
} & FirstStepsProps) {
  const t = useTranslations("Dashboard.steps");
  const main = (href: React.ComponentProps<typeof Link>["href"], label: string) => (
    <Button asChild variant={isNext ? "default" : "outline"} size="sm">
      <Link href={href}>{label}</Link>
    </Button>
  );
  switch (step) {
    case "categories":
      return main("/import", t("categories.action"));
    case "people":
      return (
        <>
          <Button asChild variant="ghost" size="sm">
            <Link href="/people">{t("people.byHand")}</Link>
          </Button>
          {main("/import?file=people", t("people.action"))}
        </>
      );
    case "project":
      return isNext ? newProject.next : newProject.later;
    case "choose": {
      const only = chooseTarget(portfolio);
      return only
        ? main(`/projects/${only.projectId}`, t("choose.actionOnly"))
        : main("/projects?tab=decide", t("choose.action"));
    }
  }
}
