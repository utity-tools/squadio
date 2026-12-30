import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { ListRow, ListRows } from "@/components/ui/list-rows";
import { CardPanel } from "@/components/ui/panel";
import { Link } from "@/i18n/navigation";
import { type FirstStep, chooseTarget, firstSteps } from "@/lib/portfolio/first-steps";
import type { Portfolio } from "@/lib/portfolio/portfolio";
import { cn } from "@/lib/utils";

/** «Nuevo proyecto», for those who may create one: the main action, and outlined and small. */
export type NewProjectButtons = { next: ReactNode; later: ReactNode };

type FirstStepsProps = { portfolio: Portfolio; newProject: NewProjectButtons };

/**
 * «Primeros pasos» (I-02; docs/domain.md, "First steps"): the four steps in a card, those done
 * ticked, and only the next one on the subtle surface with its action. Nothing once all are done,
 * which is when the first scenario is chosen.
 */
export function FirstSteps({ portfolio, newProject }: FirstStepsProps) {
  const t = useTranslations("Dashboard.steps");
  const steps = firstSteps(portfolio);
  const done = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done)?.key;
  if (!next) return null;

  return (
    <CardPanel
      title={t("title")}
      action={
        <span className="text-small whitespace-nowrap text-muted-foreground tabular-nums">
          {t("progress", { done, total: steps.length })}
        </span>
      }
      className="max-w-form"
    >
      <ListRows as="ol">
        {steps.map((step, index) => (
          <Step key={step.key} step={step} number={index + 1} isNext={step.key === next}>
            {step.key === next && (
              <StepActions step={step.key} portfolio={portfolio} newProject={newProject} />
            )}
          </Step>
        ))}
      </ListRows>
    </CardPanel>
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
    <ListRow
      aria-current={isNext ? "step" : undefined}
      className={cn(
        "flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 py-2",
        isNext && "bg-subtle",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-6 shrink-0 place-items-center rounded-full border text-caption font-semibold tabular-nums",
          step.done && "border-transparent tint-ok text-status-ok-text",
          isNext && "border-brand-solid text-brand-text",
        )}
      >
        {step.done ? <CheckIcon className="size-4" /> : number}
      </span>
      <div className="flex min-w-0 flex-1 basis-60 flex-col">
        <span className={cn("text-body", isNext ? "font-semibold" : "font-medium")}>
          {t(`${step.key}.title`)}
          {step.done && <span className="sr-only"> · {t("done")}</span>}
        </span>
        {!step.done && (
          <span className="text-small text-muted-foreground">{t(`${step.key}.description`)}</span>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </ListRow>
  );
}

/** The next step's action, the page's primary one; adding people offers both ways. */
function StepActions({
  step,
  portfolio,
  newProject,
}: {
  step: FirstStep["key"];
} & FirstStepsProps) {
  const t = useTranslations("Dashboard.steps");
  const main = (href: React.ComponentProps<typeof Link>["href"], label: string) => (
    <Button asChild size="sm">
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
      return newProject.next;
    case "choose": {
      const only = chooseTarget(portfolio);
      return only
        ? main(`/projects/${only.projectId}`, t("choose.actionOnly"))
        : main("/projects?tab=decide", t("choose.action"));
    }
  }
}
